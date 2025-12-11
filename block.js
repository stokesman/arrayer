import { getSpacingPresetCssVar, useBlockProps } from '@wordpress/block-editor';
import { dispatch } from '@wordpress/data';
import { createRoot, createElement as el } from '@wordpress/element';
import { store as noticesStore } from '@wordpress/notices';
import copyTextToClipboard from 'copy-text-to-clipboard';
import { initialize as readyStore } from 's8-arrayer-store';
import initializeEdit from './edit.js';
import icon from './icon.jsx';
import BreakpointStyler from './breakpoint-styler.js';

const { registerBlockType } = window.wp.blocks;

const { addFilter } = window.wp.hooks;

/** @import {BlockAttributes, BlockScriptModuleData} from "$types" */

const getArrayerScriptData = () => {
	try {
		const dataScript = document.getElementById( 'wp-script-module-data-s8-arrayer-block' );
		if ( ! dataScript ) throw new ReferenceError(
			undefined,
			{ cause: 'The script module data element was not found.' }
		);
		/** @type {BlockScriptModuleData} */
		const data = JSON.parse( dataScript.textContent );
		return data;
	} catch ( err ) {
		if ( ! ( err instanceof Error ) ) throw err;

		const userMessage = 'Arrayer block cannot be registered due to an error.';
		const detailedMessage = `${ userMessage }\n${
			[ err.name, err.message, err.cause ].filter( Boolean ).join('\n')
		}`;
		dispatch( noticesStore ).createErrorNotice(
			userMessage,
			{ actions: [
				{
					label: 'Copy error',
					/** @param {MouseEvent & {currentTarget: HTMLButtonElement}} event */
					onClick: ( { currentTarget } ) => {
						const didCopy = copyTextToClipboard( detailedMessage );
						if ( didCopy )
							currentTarget.textContent = 'Copied ✔️';
						else alert(
							`Copy unsuccesful.\nTo report the original error, copy what follows:\n\n${ detailedMessage }`
						)
					}
				}
			] }
		);
	}
}

const data = getArrayerScriptData();

if ( data ) {
	const {
		editorStyleId,
		partialBlockType: { name: blockName, ...partialBlockType },
		restPaths,
	} = data;

	// Moves the editor style to the body so less specificity hacks are required
	// for the styles to have precedence over wp-components CSS-in-JS styles.
	document.body.appendChild( /** @type {HTMLLinkElement} */(
		document.getElementById( editorStyleId ) )
	);

	const edit = initializeEdit( data );

	readyStore( restPaths, partialBlockType.title );

	addFilter(
		'blocks.getBlockDefaultClassName',
		's8-arrayer/set-block-custom-class-name',
		( className, $blockName ) =>
			blockName === $blockName ? baseClassname() : className,
	);

	/** @type {typeof registerBlockType<BlockAttributes>} */(registerBlockType)(
		blockName, {
		...partialBlockType,
		icon,
		edit,
		save: ( { attributes, attributes: { images, method } } ) => {
			if ( ! images || images.length < 1 ) return null;

			const styleMap = new Map();
			const innards = images.map( ( { src, aspectRatio, style = {} }, index ) => {
				const { gridRowEnd, gridColumnEnd, ...restStyle } = style;
				if ( gridRowEnd || gridColumnEnd )
					styleMap.set(
						`:scope .${ baseClassname( '/liner' )} img:nth-of-type(${ index + 1 })`,
						[
							gridRowEnd && `grid-row-end:${ gridRowEnd }`,
							gridColumnEnd && `grid-column-end:${ gridColumnEnd }`
						]
					);
				return el( 'img', {
					src,
					style: restStyle,
					alt: '',
					key: index,
					className: getAspectClass( aspectRatio ),
				} )
			} );
			let css = '';
			for ( const [ selector, rules ] of styleMap )
				css = `${ css }${ selector }{${ rules.filter( Boolean ).join(';') }}`;
			return el(
				'div',
				useBlockProps.save( {
					className: `method-${ method }`,
					style: getGapStyle( attributes )
				} ),
				// Dynamic rendering adds the breakpoint set modifier classname.
				el( 'div', { className: baseClassname( '/liner' ) }, innards),
				css && el( 'style', null, css )
			);
		}
	} );

	// Renders the BreakpointStyler to its own root.
	const rootElement = document.createElement('u');
	const root = createRoot( rootElement );
	root.render( el( BreakpointStyler, { blockName } ) );
}

const mapAspects = /** @type {const} */ ( {
	'0.60': 'narrowest',
	'0.70': 'narrow',
	'1.00': 'square',
	'1.42': 'wide',
	'1.55': 'widest',
} );
const [ narrowest, narrow, square, wide, widest ] = Object.keys( mapAspects ).map( parseFloat );
/** @param {number} ratio */
export const getAspectClass = ratio => {
	const doit = () => {
		if ( Math.min( narrowest, ratio ) === ratio ) return narrowest;
		if ( Math.min( narrow, ratio ) === ratio ) return narrow;
		if ( Math.max( widest, ratio ) === ratio ) return widest;
		if ( Math.max( wide, ratio ) === ratio ) return wide;
		return square;
	}
	const value = doit();
	const key = value.toPrecision( value < 1 ? 2 : 3 );
	// console.log(mapAspects[ key ], ' - ', {ratio, key})
	return mapAspects[ key ];
};

/**
 * Poor man’s classname joiner.
 *
 * @param {unknown[]} names
 */
export const cN = ( ...names ) => names.filter( Boolean ).join( ' ' );

/**
 * @param {unknown} value
 * @return {value is string}
 */
const isNonEmptyString = ( value ) => {
    return typeof value === 'string' && value !== '';
}

/**
 * Joins names into a classname selector.
 *
 * @param {unknown[]} names
 */
export const cS = ( ...names ) => {
	return `.${ names.filter( isNonEmptyString ).map( CSS.escape ).join( '.' ) }`
};

export const baseClassname = ( suffix = '' ) => `s8-arrayer${ suffix }`;

/**
 * @param {string} base
 * @param {number} setId
 */
export const getBreakpointSetModifierClassName = ( base, setId ) =>
	setId ? `${ base }$breakpointset-${ setId }` : '';


/** @param {BlockAttributes} attributes */
export const getGapStyle = ( { gap, style = {} } ) => {
	const gapValues = gap.usePadding
		? [ style.spacing?.padding.top, style.spacing?.padding.left ]
		: gap.values;
	const [ row, column ] = gapValues.map(
		v => v === '0' ? '0px' : getSpacingPresetCssVar( v )
	);
	return { '--row-gap': row, '--column-gap': column }
}
