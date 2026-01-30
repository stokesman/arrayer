import { watch } from "node:fs/promises";

const WORDPRESS_NAMESPACE = '@wordpress/';

// This list should be kept in sync with:
// https://github.com/WordPress/gutenberg/blob/trunk/packages/dependency-extraction-webpack-plugin/lib/util.js#L2
// Or actually, a better place to check in the future may be their new build tooling externals plugin:
// https://github.com/WordPress/gutenberg/blob/trunk/packages/wp-build/src/wordpress-externals-plugin.mjs
const BUNDLED_PACKAGES = [
	'@wordpress/admin-ui',
	'@wordpress/dataviews',
	'@wordpress/dataviews/wp',
	'@wordpress/icons',
	'@wordpress/interface',
	'@wordpress/sync',
	'@wordpress/undo-manager',
	'@wordpress/upload-media',
	'@wordpress/fields',
	'@wordpress/views',
];

/** @param {string} packageIdentifier */
const replaceWPNamespace = packageIdentifier =>
	packageIdentifier.replace( WORDPRESS_NAMESPACE, '' );

const BUNDLED_WP_PACKAGES = `${ BUNDLED_PACKAGES.map( replaceWPNamespace ).join( '$|' ) }$`;

// Tediously, this list should contain everything matched in `defaultRequestToExternal`
// except for the WP package matches.
const WP_HAS = [
	'moment',
	'@babel/runtime/generator',
	'lodash',
	'lodash-es',
	'jquery',
	'react',
	'react-dom',
	'react/jsx-runtime',
	'react/jsx-dev-runtime',
	// TODO: revisit the built regexp because `defaultRequestToExternal` checks for this
	// within the path not as a direct match so it’s probably being missed in the regexp.
	'react-refresh/runtime',
].join('|');

// This lets Bun do the full filtering in onResolve. The alternative would be a broader filter
// of all non-relative path imports and passing each one into `defaultRequestToExternal` to
// discover if it returns anything. That is tempting since it would seem to permit only using
// that function as the source of truth about what to globalize. Anyway, it’s not exported by
// @wordpress/dependency-extraction-webpack-plugin so while doable it’s not like a contract.
const resolveFilterUnbundled =
	new RegExp(`^(${ WORDPRESS_NAMESPACE }(?!${ BUNDLED_WP_PACKAGES }).+)$|^(${ WP_HAS })$`);

/**
 * Replaces modules that are shipped with WordPress with a reference to the window global.
 * There are yet a few modules that it will miss:
 * - react-refresh/runtime
 * - @wordpress/interactivity
 * - @wordpress/interactivity-router
 * @type {import('bun').BunPlugin}
 */
const globalize = {
	name: 'globalize',
	setup: ( { onResolve, onLoad } ) => {
		onResolve(
			{ filter: resolveFilterUnbundled, namespace: 'file' },
			args => {
				const { kind, path } = args;
				// For this project it appears unnecessary to check `kind` but it’s
				// a reminder that it’s a thing.
				if ( kind === 'import-statement' ) {
					// Keep the path (unresolved) and change the namespace so onLoad
					// can handle just that namespace and doesn’t need to filter.
					return {
						path,
						namespace: 'globalize',
					};
				}

				return null;
			}
		);
		onLoad(
			{ filter: /.*/, namespace: 'globalize' },
			args => {
				const globalAccessor = defaultRequestToExternal( args.path );
				return {
					contents: `module.exports = window.${
						Array.isArray( globalAccessor )
							? globalAccessor.join('.')
							: globalAccessor
					}`,
				};
			}
		);
	},
};

/**
 * @param {Pick<Bun.BuildConfig,'entrypoints'|'minify'|'outdir'>} params
 */
async function runBuild( params ) {
	const startTime = performance.now();

	const result = await Bun.build( {
		plugins: [ globalize ],
		jsx: {
			runtime: 'classic',
		},
		...params
	} );

	const buildTime = (performance.now() - startTime).toFixed(0);

	// Trust Bun to tell us all about it on failure.
	if ( ! result.success ) return;

	// It’d be neat to show the actual number of modules that form the bundles
	// like Bun does with CLI usage. I think that require tracking with another
	// plugin perhaps because that data seems absent from `BuildOutput`
	console.log(`Bundled into ${ result.outputs.length } outputs in ${ buildTime }ms\n`);

	const sortedOutputs = [...result.outputs].sort((a, b) => {
		if (a.kind === 'entry-point' && b.kind !== 'entry-point') return -1;
		if (a.kind !== 'entry-point' && b.kind === 'entry-point') return 1;
		return 0;
	});

	const mappedOutputs = sortedOutputs.map( output => ( {
		'Name': output.path.split('/').pop() || '',
		'(KB)': ( output.size / 1024 ).toFixed( 2 ),
		'Type': output.kind === 'entry-point' ? '(entry point)' : '(asset)',
	} ) );

	printColumns( mappedOutputs, Object.keys( mappedOutputs[0] ), { indent: '  ' } );

	if (result.logs.length > 0) {
		console.warn( '\nBuild succeeded with warnings:' );
		for ( const message of result.logs ) {
			// Bun will pretty print the message object
			console.warn(message);
		}
	}
}

const args = process.argv.slice(2);
const buildParams = {
	entrypoints: [ './block.js', './view.css' ],
	outdir: './build',
	minify: args.includes( '--minify' ),
	env: 'inline',
}

await runBuild( buildParams );

const END_WATCH = 'Watch ended.';

if ( args.includes( '--watch' ) ) {
	const ac = new AbortController();
	const { signal } = ac;
	// Closes watcher when Ctrl-C is pressed.
	process.once( 'SIGINT', () => {
		ac.abort( END_WATCH );
	} );
	try {
		// Watches non-recursively which is fine for now. This does rebuild for
		// unrelated files too. What might be ideal is to watch only files that
		// are entry points or local files imported by them.
		const watcher = watch( process.cwd(), { signal } );
		for await ( const event of watcher ) {
			console.log( `Detected ${ event.eventType } in ${ event.filename }` );
			await runBuild( buildParams );
		}
	} catch ( err ) {
		if ( err === END_WATCH ) {
			console.log( `\n${ err }` );
			process.exitCode = 0;
		} else
			throw err;
	}
}

// Ripped from @wordpress/dependency-extraction-webpack-plugin
/**
 * Default request to global transformation
 *
 * Transform @wordpress dependencies:
 * - request `@wordpress/api-fetch` becomes `[ 'wp', 'apiFetch' ]`
 * - request `@wordpress/i18n` becomes `[ 'wp', 'i18n' ]`
 *
 * @param {string} request Module request (the module name in `import from`) to be transformed
 * @return {string|string[]|undefined} The resulting external definition. Return `undefined`
 *   to ignore the request. Return `string|string[]` to map the request to an external.
 */
function defaultRequestToExternal( request ) {
	switch ( request ) {
		case 'moment':
			return request;

		case '@babel/runtime/regenerator':
			return 'regeneratorRuntime';

		case 'lodash':
		case 'lodash-es':
			return 'lodash';

		case 'jquery':
			return 'jQuery';

		case 'react':
			return 'React';

		case 'react-dom':
			return 'ReactDOM';

		case 'react/jsx-runtime':
		case 'react/jsx-dev-runtime':
			return 'ReactJSXRuntime';
	}

	if ( request.includes( 'react-refresh/runtime' ) ) {
		return 'ReactRefreshRuntime';
	}

	if ( BUNDLED_PACKAGES.includes( request ) ) {
		return undefined;
	}

	if ( request.startsWith( WORDPRESS_NAMESPACE ) ) {
		return [
			'wp',
			camelCaseDash( request.substring( WORDPRESS_NAMESPACE.length ) ),
		];
	}
}

// Ripped from: @wordpress/dependency-extraction-webpack-plugin
/**
 * Given a string, returns a new string with dash separators converted to
 * camelCase equivalent. This is not as aggressive as `_.camelCase` in
 * converting to uppercase, where Lodash will also capitalize letters
 * following numbers.
 *
 * @param {string} string Input dash-delimited string.
 * @return {string} Camel-cased string.
 */
function camelCaseDash( string ) {
	return string.replace( /-([a-z])/g, ( _, letter ) => letter.toUpperCase() );
}

/**
 * Prints an array of data objects in a columnar format.
 *
 * @param {Array<Record<string, string>>} data             The array of data to print.
 * @param {Array<string>}                 columns          The keys to use as columns, in order.
 * @param {Object}                        [options]
 * @param {string}                        [options.indent] Indent on whole “table”.
 */
function printColumns( data, columns, { indent = '' } = {} ) {
	if (data.length === 0) {
		console.log('(No data to display)');
		return;
	}

	// 1. Find the maximum width for each column
	const columnWidths = columns.map(col => {
		// Find the longest string length for this column across all data rows
		// and the column header itself.
		const maxDataWidth = Math.max( ...data.map(
			row => String( row[ col ] || '').length
		) );
		const headerWidth = col.length;
		return Math.max( maxDataWidth, headerWidth );
	});

	// 2. Create a separator line (e.g., "-------  -------  -------")
	const separator = columnWidths.map(width => '-'.repeat( width )).join('  ');

	// 3. Print the header row
	const headerRow = columns.map((col, i) => col.padEnd( columnWidths[i] )).join('  ');
	console.log( `${ indent }${ headerRow }` );
	console.log( `${ indent }${ separator }` );

	// 4. Print each data row
	data.forEach( ( row, i, { length } ) => {
		const formattedRow = columns.map( (col, i) => {
			// Get the value, convert to string, and pad it to the column width
			return String( row[ col ] || '' ).padEnd( columnWidths[i] );
		} ).join('  ');
		console.log( `${indent}${formattedRow}`, i === (length - 1) ? '\n' : '' );
	});
}
