import { Button, Popover } from "@wordpress/components";
import { useRefEffect } from "@wordpress/compose";
import { useImperativeHandle, useReducer, useRef, useState } from "@wordpress/element";
import styles from './editor.module.css';

/** @import {CSSProperties, Dispatch, KeyboardEventHandler, MouseEventHandler, Reducer, RefObject, SetStateAction} from "react" */
/** @import {BlockAttributes, BlockEditProps} from '$types' */

/** @typedef {ReturnType<typeof usePlacementMode>['dispatch']} setPlacementState */
/** @typedef {ReturnType<NonNullable<ReturnType<typeof usePlacementMode>['bindItem']>>} ItemPlacingProps */

const placingInitialState = { isActive: false, placing: -1 };
/** @type {Reducer<typeof placingInitialState, Partial<typeof placingInitialState>>} */
const placingReducer = ( state, incoming ) => {
	const nextIsPlacementMode = incoming.isActive ?? state.isActive;
	return {
		isActive: nextIsPlacementMode,
		placing: nextIsPlacementMode ? incoming.placing ?? -1 : -1,
	}
}
/**
 * @param {BlockAttributes} attributes
 * @param {BlockEditProps<BlockAttributes>['setAttributes']} setAttributes
 * @param {string} linerSelector
 */
export const usePlacementMode = ( attributes, setAttributes, linerSelector ) => {
	const [ { isActive, placing }, dispatch ] = useReducer(
		placingReducer,
		placingInitialState
	);

	/** @type {Parameters<PlacingPopover>[0]['handle']} */
	const placePopoverRef = useRef(null);

	/** @type {ReturnType<typeof useRefEffect<HTMLElement>>} */
	const effectPlacingPopoverAnchor = useRefEffect( ( element ) => {
		console.log('effectPlacingPopoverAnchor', {element, setAnchor: placePopoverRef.current} )
		placePopoverRef.current?.( element );
	}, [] );

	let bindItem;
	let itemPopover;
	if ( isActive ) {
		const { images } = attributes;
		/** @param {CSSProperties} style */
		const setItemStyle = ( style ) => {
			const itemData = images.at( placing );
			if ( ! ( itemData ) ) return;

			/** @type {typeof style} */
			const nextStyle = {};
			itemData.style ||= {};
			const sharedKeys = new Set( /** @type {Array<keyof typeof style>} */( [
				...Object.keys( style ),
				...Object.keys( itemData.style )
			] ) );
			for ( const key of sharedKeys ) {
				const nextValue = style[ key ];
				// Omits keys with nullish values as a way to unset them.
				if ( nextValue == null && key in style ) continue;

				nextStyle[ key ] = nextValue ?? itemData.style[ key ];
			}
			images[ placing ] = { ...itemData, style: nextStyle };
			setAttributes( { ...attributes, images: [ ...images ] } );
		};
		/** @param {number} index */
		bindItem = ( index ) => ({
			ref:  placing === index ? effectPlacingPopoverAnchor : null,
			/** @type {MouseEventHandler<HTMLElement & { dataset: { index: string }}>} */
			onClick: ( { currentTarget } ) => {
				const itemIndex = parseInt( currentTarget.dataset.index );
				dispatch( {
					placing: placing === itemIndex ? -1 : itemIndex
				} )
			},
			...( placing !== -1 && {
				/** @type {KeyboardEventHandler<HTMLElement>} */
				onKeyDownCapture: ( event ) => {
					const { key, currentTarget } = event;
					const { defaultView } = currentTarget.ownerDocument;
					const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[ key ];
					if ( ! delta || ! defaultView ) return;

					event.preventDefault();
					const crossAxis = /L|R/.test( key ) ? 'Column' : 'Row';
					const { getComputedStyle } = defaultView;
					const place = /** @type {const} */( `grid${ crossAxis }End` );
					const span = /** @type {const} */( `grid${ crossAxis }Start` );
					const gridElement = currentTarget.closest(linerSelector);
					const imageData = images.at( placing );
					const placeValue = imageData.style?.[ place ] ?? computeAutoPlacement(
						getComputedStyle( gridElement ),
						currentTarget,
						/** @type {Lowercase<typeof crossAxis>} */(crossAxis.toLowerCase())
					);
					const spanValue = getComputedStyle( currentTarget )[ span ];
					const min = 1 + ~~spanValue.replace( 'span ', '' );
					/** @todo Having this hard coded makes no sense. Particularly, for the
					 * rows which have no predictable end. */
					const max = 13;
					const nextPlaceValue = Math.max(
						min,
						Math.min( max, ~~placeValue + delta )
					)
					setItemStyle( { [ place ]: nextPlaceValue } );
				}
			} ),
		} );
		itemPopover = isActive && (
			<PlacingPopover
				itemData={ images[ placing ] }
				handle={ placePopoverRef }
				setItemStyle={ setItemStyle }
			/>
		);
	}
	return {
		state: { isActive, placing },
		dispatch,
		bindItem,
		itemPopover,
	}
};

/**
 * Computes the `grid-row-end` or `grid-column-end` value of an auto-placed grid item.
 *
 * @param {CSSStyleDeclaration} gridStyleDeclaration
 * @param {HTMLElement} gridItem
 * @param {'column'|'row'} crossAxis
 */
const computeAutoPlacement = ( gridStyleDeclaration, gridItem, crossAxis ) => {
	const [ offsetLength, offsetAxis ] = 'column' === crossAxis
		? [ 'offsetWidth', 'offsetLeft' ]
		: [ 'offsetHeight', 'offsetTop' ];
	const { [ offsetAxis ]: length, [ offsetLength ]: from } = gridItem;
	const gridSize = parseFloat( gridStyleDeclaration.gridAutoRows );
	/** @¿ Can gap come back as a % value? If so, this doesn’t account for it. */
	let gap = parseFloat( gridStyleDeclaration[ `${ crossAxis }-gap` ] );
	if ( Number.isNaN( gap ) ) gap = 0;
	return 1 + Math.round( ( from + length ) / ( gridSize + gap ) );
};

/**
 * @typedef {Dispatch<SetStateAction<HTMLElement|undefined>>} PlacingPopoverHandle
 */
/**
 * @typedef PlacingPopoverProps
 * @property {Record<string, unknown>} itemData
 * @property {RefObject<null|PlacingPopoverHandle>} handle
 * @property {(style: CSSProperties) => void} setItemStyle
 */

/** @param {PlacingPopoverProps} props */
export const PlacingPopover = ( { itemData, handle, setItemStyle } ) => {
	/** @type {ReturnType<typeof useState<HTMLElement>>} */
	const [ anchor, setAnchor ] = useState();
	useImperativeHandle( handle, () => setAnchor, [] );
	if ( ! anchor || ! itemData ) return;

	const { style: { background } } = anchor;
	const { gridColumnEnd, gridRowEnd } = itemData.style ?? {};
	const [ disabled, text ] = ! [ gridRowEnd, gridColumnEnd ].some( Boolean )
		? [ true, 'auto' ]
		: [ false, `${
					gridRowEnd == null ? 'auto' : gridRowEnd
				} / ${
					gridColumnEnd == null ? 'auto' : gridColumnEnd
				}`
		  ]

	return (
		<Popover
			anchor={ anchor }
			animate={ false }
			className={ styles.placeOverlay }
			focusOnMount={ false }
			placement={ 'overlay' }
			variant={ 'unstyled' }
			style={ { '--gc': background } }
			__unstableSlotName="block-toolbar"
		>
			<div className={ styles.placePill }>
				<Button
					accessibleWhenDisabled
					disabled={ disabled }
					variant="link"
					className={ styles.placeReset }
					onClick={ () => {
						setItemStyle( { gridRowEnd: void 0, gridColumnEnd: void 0 } );
					} }
					label="Reset"
					showTooltip={ ! disabled }
				>
					{ text }
				</Button>
			</div>
		</Popover>
	);
};
