import apiFetch from '@wordpress/api-fetch';
import { createReduxStore, register, dispatch } from '@wordpress/data';
import { store as coreDataStore } from '@wordpress/core-data';

const baseState = {
	/** @type {number|null} */
	editingBreakpointSetId: null,
	defaultBreakpointSetId: -1,
}

/** @type {Record<string, string>} */
let restPaths;

/**
 * @param {Record<string, string>} $restPaths
 * @param {string} blockTitle
 */
export const initialize = async ( $restPaths, blockTitle ) => {
	restPaths = $restPaths;

	Object.assign(
		baseState,
		{
			defaultBreakpointSetId:
				// This is curious, if fetched in the console, it’s not an array response
				// but maybe it has something to do with the preloaded caching…
				( await apiFetch( { path: restPaths.defaultBreakpointSetId } ) )[ 0 ],
		}
	);

	dispatch( coreDataStore ).addEntities( [
		{
			name: 'breakpointSet',
			plural: 'breakpointSets',
			kind: 'arrayer-breakpoint-set',
			baseURL: `${ restPaths.breakpointSets }`,
			// baseURLParams: { context: 'edit' },
			label: `${ blockTitle } Breakpoint Set`,
			getTitle: ( record ) => record?.label || 'Breakpoint set label',
		}
	] );

	register( store );
}

export const store = createReduxStore( 's8-arrayer', {
	/**
	 * @param {typeof baseState} state
	 * @param {{type: import("$types").StoreActionType, id: number | null}} action
	 */
	reducer: ( state = baseState, action ) => {
		const { type, ...payload } = action;
		switch ( type ) {
			case 'DEFAULT_BREAKPOINT_SET': {
				return payload.id
					? { ...state, defaultBreakpointSetId: payload.id }
					: state;
			}
			case 'EDITING_BREAKPOINT_SET':
				return {
					...state,
					editingBreakpointSetId: payload.id ?? null,
				};
		}
		return state;
	},
	actions: {
		/** @type {import("$types").ActionCreator<[id: number], {id?: number}>} */
		setDefaultBreakpointSet: async ( id ) => {
			let saved;
			try {
				saved = await apiFetch( {
					path: restPaths.defaultBreakpointSetId,
					method: 'PUT',
					data: id }
				);
			} catch ( rrr ) {
				console.log( rrr );
				// createErrorNotice( rrr.message, {
				// 	type: 'snackbar',
				// 	explicitDismiss: true,
				// } );
				return { type: 'DEFAULT_BREAKPOINT_SET' };
			}
			return {
				type: 'DEFAULT_BREAKPOINT_SET',
				id,
			}
		},
		/** @type {import("$types").ActionCreator<[id: number], {id: number}>} */
		startEditingBreakpointSet: ( id ) => ( {
			type: 'EDITING_BREAKPOINT_SET',
			id
		} ),
		/** @type {import("$types").ActionCreator} */
		endEditingBreakpointSet: () => ( { type: 'EDITING_BREAKPOINT_SET' } ),
	},
	selectors: {
		/** @param {typeof baseState} state */
		getEditingBreakpointSetId: ( state ) => state.editingBreakpointSetId,
		/** @param {typeof baseState} state */
		getDefaultBreakpointSetId: ( state ) => state.defaultBreakpointSetId,
	}
} );
