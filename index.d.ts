import type { BlockEditProps as BaseBlockEditProps } from '@wordpress/blocks';

interface BlockEditContext {
	postId?: number;
	postType?: string;
	queryId?: number;
}

// Adds properties lacking in definitely typed block edit props.
export type BlockEditProps<A> = BaseBlockEditProps<A> & {
	isSelectionEnabled: boolean;
	insertBlocksAfter?: (blocks) => void;
	mergeBlocks?: (forward: boolean) => void;
	name: string;
	onRemove?: () => void;
	onReplace?: (blocks, indexToSelect, initialPosition) => void;
	__unstableLayoutClassNames?: string;
	__unstableParentLayout: { contentSize: string; wideSize: string };
	readonly context: BlockEditContext;
};

declare module '*.module.css' {
	const $: { readonly [x: string]: string };
	export default $;
}

// If block.json could be imported as a const, this definition file would not be needed.
import type BlockDefinition from './block.json.d.ts';

export type BlockScriptModuleData = {
	editorStyleId: string;
	partialBlockType: Pick<
		BlockDefinition,
		'name' | 'title' | 'description' | 'attributes' | 'supports'
	>;
	pexelsKey: string | null;
	restPaths: Record<string, string>;
};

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

export interface BlockAttributes
	extends InferBlockAttributesTypes<BlockDefinition['attributes']> {
	// It’d be cool to make the generics capable of infering this but as of now
	// there’s not any additional data in the attribute defintion to go off of.
	images?: ImagesAttribute;
}

type ImagesAttribute = Array<{
	id?: number;
	src: string;
	aspectRatio: number;
	style?: import('react').CSSProperties;
	link?: string;
}>;

// Store

export type StoreActionType = 'DEFAULT_BREAKPOINT_SET' | 'EDITING_BREAKPOINT_SET';

export type ActionCreator<A = [], T = Record<string, unknown>> = (
	...args: A
) => T & { type: StoreActionType };
