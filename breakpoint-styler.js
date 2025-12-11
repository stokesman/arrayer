import { store as blockEditorStore, useStyleOverride, } from '@wordpress/block-editor';
import { store as coreDataStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { store } from 's8-arrayer-store';
import { baseClassname, cS, getBreakpointSetModifierClassName } from './block.js';

// These are duplicated in the render.php. Perhaps it’s worth making the source
// of truth the server.
const firstBreakGubbins = `
		display: grid;
		gap: var(--row-gap) var(--used-column-gap);`;

/**
 * Gets the CSS for a single break within a breakpoint set.
 * @param {string} query
 * @param {number} count
 * @param {string} selector
 * @param {boolean} withGubbins
 */
const getBreakCSS = ( query, count, selector, withGubbins ) => `
@container ${ baseClassname( '-i-size' ) } (${ query }) {
	${ selector } {${ withGubbins ? firstBreakGubbins : '' }
		--query: '${ query }';
		--upto: ${ count };
	}
}`

/**
 * Renders nothing and writes styles for any used breakpoint sets. This serves
 * to share the styles across Arrayer blocks instead of each writing their own.
 *
 * @param {Object} props
 * @param {string} props.blockName
 */
// Originally I’d looked to have the block’s edit function call a function that
// queues style generation for its used breakpoint set. As compared to this, it
// would seem to be nicer in a couple of ways:
// - avoiding the need to subscribe to the blocks store to find the used sets
// - being able to return the modifier classname to the block
// Yet it seemed more complicated or intensive to avoid duplicated style
// generation. Perhaps I missed something though…
export default ( { blockName } ) => {
	const usedBreakpointSetIds = useSelect( $ => {
		const blockIdList = $( blockEditorStore ).getBlocksByName( blockName );
		if ( blockIdList.length < 1 ) return []

		const defaultId = $( store ).getDefaultBreakpointSetId();
		const usages = new Set();
		for ( const blockId of blockIdList )
			usages.add(
				$( blockEditorStore ).getBlockAttributes( blockId )
					.breakpointSet ?? defaultId
			)
		return [ ...usages ];
	}, [] );
	const entityArgs = [ 'arrayer-breakpoint-set', 'breakpointSet' ];
	// TODO: this same select pattern is used in the BreakpointSetsManager (inspector.jsx)
	// and perhaps it can be extracted to a function.
	const records = useSelect(
		$ => {
			const {
				getEntityRecords,
				hasEditsForEntityRecord,
				getEditedEntityRecord
			} = $( coreDataStore );
			const saved = getEntityRecords( ...entityArgs );

			if ( ! saved ) return;

			const withEdits = [];
			for ( const record of saved ) {
				const hasEdits = hasEditsForEntityRecord( ...entityArgs, record.id );
				withEdits.push(
					hasEdits
						? getEditedEntityRecord( ...entityArgs, record.id )
						: record
				)
			}
			return withEdits;
		},
		[]
	) ?? [];

	const linerSelectorBase = baseClassname( '/liner' );
	let css = '';
	// Write container width queries.
	// Adding --query is just to make it possible to detect the query container matches (hack until 🤞 \`matchContainer\` is a thing).
	for ( const { breaks, id } of records ) {
		if ( ! usedBreakpointSetIds.includes( id ) ) continue;
		const linerSelector = cS(
			linerSelectorBase,
			getBreakpointSetModifierClassName( linerSelectorBase, id ),
		);
		for ( let i = 0; i < breaks.length; i++ ) {
			const [ query, count ] = breaks[ i ];
			css += getBreakCSS( query, count, linerSelector, i === 0 );
		}
	}
	useStyleOverride( { css } );
	return null;
};
