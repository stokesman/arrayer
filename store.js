const { apiFetch } = wp;
const { createReduxStore, register, dispatch } = wp.data;
const { store: coreDataStore } = wp.coreData;

const baseState = {
	editingBreakpointSetId: null,
	defaultBreakpointSetId: -1,
}

let restPaths;

export const initialize = async ( $restPaths ) => {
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
			label: 'Arrayer Breakpoint Set',
			getTitle: ( record ) => record?.label || 'Breakpoint set label',
		}
	] );

	register( store );
}

export const store = createReduxStore( 's8-arrayer', {
	reducer: ( state = baseState, action ) => {
		const { type, ...payload } = action;
		switch ( type ) {
			case 'DEFAULT_BREAKPOINT_SET': {
				return { ...state, defaultBreakpointSetId: payload.id };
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
				return;
			}
			return {
				type: 'DEFAULT_BREAKPOINT_SET',
				id,
			}
		},
		startEditingBreakpointSet: ( id ) => ( {
			type: 'EDITING_BREAKPOINT_SET',
			id
		} ),
		endEditingBreakpointSet: () => ( { type: 'EDITING_BREAKPOINT_SET' } ),
	},
	selectors: {
		getEditingBreakpointSetId: ( state ) => state.editingBreakpointSetId,
		getDefaultBreakpointSetId: ( state ) => state.defaultBreakpointSetId,
	}
} );
