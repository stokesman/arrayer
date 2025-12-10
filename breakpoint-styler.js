import { store as blockEditorStore, useStyleOverride, } from '@wordpress/block-editor';
import { store as coreDataStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { store } from 's8-arrayer-store';
import { baseClassname, cS, getBreakpointSetModifierClassName } from './block.js';

/**
 * Renderless component responsible writing styles for any used breakpoint sets.
 * This serves for sharing the styles across Arrayer blocks instead of each one
 * writing its own.
 *
 * @param {Object} props
 * @param {string} props.blockName
 */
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

	let css = '';
	// Write container width queries.
	// Adding --query is just to make it possible to detect the query container matches (hack until 🤞 \`matchContainer\` is a thing).
	for ( const record of records ) {
		if ( ! usedBreakpointSetIds.includes( record.id ) ) continue;
		const linerSelectorBase = baseClassname( '/liner' );
		const linerSelector = cS(
			linerSelectorBase,
			getBreakpointSetModifierClassName( linerSelectorBase, record.id ),
		);
		for ( const [ query, count ] of record.breaks ) {
			css = `${ css }@container ${ baseClassname( '-i-size' ) } (${ query }) {
				${ linerSelector } {
					--query: '${ query }';
					--upto: ${ count };
				}
			}`;
		}
	}
	useStyleOverride( { css } );
	return null;
};
