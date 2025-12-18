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

// If block.json could be imported as a const, this definition file would not be needed.
import type BlockDefinition from './block.json.d.ts';

export type BlockScriptModuleData = {
	editorStyleId: string
	partialBlockType: Pick< BlockDefinition,
		'name' |
		'title' |
		'description' |
		'attributes' |
		'supports'
	>
	pexelsKey: string | null
	restPaths: Record<string, string>
}

type BlockAttributeTypeMap = {
    string: string;
    integer: number;
    number: number;
    boolean: boolean;
    array: unknown[];
    object: { [key: string]: unknown };
 };

type InferBlockAttributeType<T> = T extends { type: infer U; enum: infer V }
    ? V extends readonly unknown[]
        ? V[number]
        : BlockAttributeTypeMap[U & keyof BlockAttributeTypeMap]
    : T extends { type: infer U }
    ? BlockAttributeTypeMap[U & keyof BlockAttributeTypeMap]
    : never;

type InferBlockAttributesTypes<T> = {
    [K in keyof T]: InferBlockAttributeType<T[K]>;
};

export interface BlockAttributes extends InferBlockAttributesTypes< BlockDefinition[ 'attributes' ] > {
	// It’d be cool to make the generics capable of infering this but as of now
	// there’s not any additional data in the attribute defintion to go off of.
	images: ImagesAttribute
};

type ImagesAttribute = Array<{
	src: string
	aspectRatio: number
	style?: import('react').CSSProperties
	link?: string
}>;

// Store

export type StoreActionType = 'DEFAULT_BREAKPOINT_SET' | 'EDITING_BREAKPOINT_SET';

export type ActionCreator< A = [], T = Record<string, unknown> > =
	( ...args: A ) => (T & { type: StoreActionType } ); 
