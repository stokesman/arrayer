export declare global {
	interface Window {
		wp: {
			// A few of these are expected to resolve thanks to TS library caches.
			// Not all @wordpress packages are saved as dependencies, just some of
			// the ones that export their own types where otherwise the cache would
			// pull from the `@types` definitions.
			apiFetch: typeof import('@wordpress/api-fetch').default
			blocks: typeof import('@wordpress/blocks')
			blockEditor: typeof import('@wordpress/block-editor')
			// It’d be great to used these types but there’s a rather annoying amount
			// of warnings mostly due to `children` not being recognized while using
			// `createElement` perhaps if the project is converted to JSX this will
			// be alleviated.
			// components: typeof import('@wordpress/components')
			compose: typeof import('@wordpress/compose')
			coreData: typeof import('@wordpress/core-data')
			data: typeof import('@wordpress/data')
			element: typeof import('@wordpress/element')
			hooks: typeof import('@wordpress/hooks')
		};
	}
}

export type BlockScriptModuleData = {
	editorStyleId: string
	partialBlockType: {
		name: string
		title: string
		icon: string
		description: string
		attributes: Record<string, Record<string, unknown>>
		supports: Record<string, boolean | Record<string, unknown>>
	}
	pexelsKey: string
	restPaths: Record<string, string>
}

export type StoreActionType = 'DEFAULT_BREAKPOINT_SET' | 'EDITING_BREAKPOINT_SET';

export type ActionCreator< A = [], T = Record<string, unknown> > =
	( ...args: A ) => (T & { type: StoreActionType } ); 
