const { apiFetch } = wp;
const { createReduxStore, register, dispatch } = wp.data;
const { store: coreDataStore } = wp.coreData;

const baseState = {
	// It’s expected that this is immediately overwritten from the settings request
	// but at present the block would crash in case that somehow fails. Maybe it’s
	// better to remove this and add some guards/defaults to avoid the block crashing.
	// Yet perhaps this can be part of how some baseline styles are generated.
	breakpointSets: [
		{
			id: -1,
			label: 'Static fallback',
			breaks: [ [ "width >= 300px", 2 ] ],
		}
	],
	editingBreakpointSet: null,
	editingBreakpointSetId: null,
	defaultBreakpointSetId: -1,
}

export const initialize = async ( restPaths ) => {
	Object.assign(
		baseState,
		{
			// breakpointSets: await apiFetch( { path: restPaths.breakpointSets } )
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
			case 'ADD_BREAKPOINT_SET':
				return {
					...state,
					breakpointSets: [
						...state.breakpointSets,
						payload.subject,
					],
					editingBreakpointSet: payload.startEditing
						? payload.subject
						: null,
				};
			case 'REPLACE_BREAKPOINT_SET': {
				const index = state.breakpointSets.indexOf( payload.subject );
				const nextState = { ...state };
				nextState.breakpointSets[ index ] = payload.replacement;
				if ( state.editingBreakpointSet === payload.subject ) {
					nextState.editingBreakpointSet = payload.replacement;
				}
				return nextState;
			}
			case 'SET_DEFAULT_BREAKPOINT_SET': {
				return { ...state, defaultBreakpointSetId: payload.id };
			}
			case 'START_EDITING_BREAKPOINT_SET':
				return {
					...state,
					editingBreakpointSet: payload.subject,
					editingBreakpointSetId: payload.subject.id,
				};
			case 'END_EDITING_BREAKPOINT_SET':
				return {
					...state,
					editingBreakpointSet: null,
					editingBreakpointSetId: null,
				};
		}
		return state;
	},
	actions: {
		addBreakpointSet: ( subject, startEditing = false ) => ( {
			type: 'ADD_BREAKPOINT_SET',
			subject,
			startEditing
		} ),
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
				type: 'SET_DEFAULT_BREAKPOINT_SET',
				id,
			}
		},
		replaceBreakpointSet: ( subject, replacement ) => ( {
			type: 'REPLACE_BREAKPOINT_SET',
			subject,
			replacement,
		} ),
		labelBreakpointSet: ( subject, nextLabel ) => ( {
			type: 'REPLACE_BREAKPOINT_SET',
			subject,
			replacement: { ...subject, label: nextLabel }
		} ),
		setBreakpoint: ( subject, index, { comparator, width, count } ) => {
			const { breaks, ...restSubject } = subject;
			const nextValues = [ ...breaks ];
			nextValues[ index ] = [ `width ${ comparator } ${ width }`, count ];
			return {
				type: 'REPLACE_BREAKPOINT_SET',
				subject,
				replacement: { ...restSubject, breaks: nextValues }
			}
		},
		startEditingBreakpointSet: ( subject ) => ( {
			type: 'START_EDITING_BREAKPOINT_SET',
			subject
		} ),
		endEditingBreakpointSet: () => ( { type: 'END_EDITING_BREAKPOINT_SET' } ),
	},
	selectors: {
		getAllBreakpointSets: ( state ) => state.breakpointSets,
		/**
		 * Gets a breakpoint set by label or the default set if label is falsy.
		 * @param {typeof baseState} state
		 * @param {string} [label]
		 */
		getBreakpointSet: ( state, label ) => {
			return state.breakpointSets.find(
				set => label ? set.label === label : set.isDefault
			)
		},
		getEditingBreakpointSet: ( state ) => state.editingBreakpointSet,
		getEditingBreakpointSetId: ( state ) => state.editingBreakpointSetId,
		getDefaultBreakpointSetId: ( state ) => state.defaultBreakpointSetId,
	}
} );
