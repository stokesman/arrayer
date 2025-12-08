// External
import { MediaPlaceholder, useBlockProps, useStyleOverride } from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { store as coreDataStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { createElement as el, Fragment, useReducer, useRef } from '@wordpress/element'
// Internal
import { Controls, Inspector, PlacingPopover } from 's8-arrayer-inspector';
import { store } from 's8-arrayer-store';
import { baseClassname, cN, getAspectClass, getGapStyle } from './block.js';
import icon from './icon.jsx';

/** @import {BlockEditProps} from "@wordpress/block-editor" */
/** @import {BlockAttributes, BlockScriptModuleData} from "$types" */

let partialBlockType;
let PEXELS_KEY;
/** @param {BlockScriptModuleData} data */
export default ( data ) => {
	( { partialBlockType } = data );
	PEXELS_KEY = data.pexelsKey;
	return Edit;
}

/**
 * @param {BlockEditProps<BlockAttributes>} props 
 */
const Edit = ( { attributes, clientId, setAttributes } ) => {
	const { images, method } = attributes;
	const hasImages = images?.length > 0;

	const [ { isPlacementMode, placing }, dispatchPlacement ] = useReducer(
		placingReducer,
		placingInitialState
	);

	const placePopoverRef = useRef();

	let imagePlacementProps,
	    placePopover;
	if ( isPlacementMode ) {
		/** @param {import('react').CSSProperties} style */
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
		imagePlacementProps = {
			/** @param {MouseEvent & {target: HTMLElement | null}} event */
			onClick: ( { target } ) => {
				const nextPlacing =
					target?.dataset.index &&
					! target.matches( '.is-placing' )
						? parseInt( target.dataset.index )
						: -1
				dispatchPlacement( { placing: nextPlacing } )
			},
			...( placing !== -1 && {
				/** @param {KeyboardEvent & {target: HTMLElement | null}} event */
				onKeyDownCapture: ( event ) => {
					const { key, target } = event;
					const { defaultView } = target?.ownerDocument ?? {}
					const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[ key ];
					if ( ! delta || ! target || ! defaultView ) return;

					event.preventDefault();
					const crossAxis = /L|R/.test( key ) ? 'Column' : 'Row';
					const { getComputedStyle } = defaultView;
					const place = /** @type {const} */( `grid${ crossAxis }End` );
					const span = /** @type {const} */( `grid${ crossAxis }Start` );
					const img = target.getElementsByTagName('img').item( placing );
					const imageData = images.at( placing );
					const placeValue = imageData.style[ place ] ?? computeAutoPlacement(
						img.parentElement, img, crossAxis
					);
					const spanValue = getComputedStyle( img )[ span ];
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
		};
		placePopover = isPlacementMode && el(
			PlacingPopover,
			{
				itemData: images[ placing ],
				handle: placePopoverRef,
				setItemStyle,
			}
		);
	}

	const blockRef = useRef();
	const blockProps = useBlockProps( {
		ref: blockRef,
		className: `method-${ method }`,
		style: getGapStyle( attributes ),
		...imagePlacementProps
	} );

	let innards = null;
	const styleMap = new Map();
	if ( hasImages )
		innards = images.map( ( { src, aspectRatio, style = {} }, index ) => {
			const { gridRowEnd, gridColumnEnd, ...restStyle } = style;
			if ( gridRowEnd || gridColumnEnd )
				styleMap.set(
					`#block-${clientId} img:nth-of-type(${ index + 1 })`,
					[
						gridRowEnd && `grid-row-end:${ gridRowEnd }`,
						gridColumnEnd && `grid-column-end:${ gridColumnEnd }`
					]
				);
			const isPlacing = placing === index;
			return el( 'img', {
				src,
				style: restStyle,
				alt: '',
				key: index,
				ref: isPlacing ? placePopoverRef.current : null,
				className: cN(
					// If the image is uploading aspectRatio won’t be accurate. For the
					// sake of polish, perhaps a ref effect could be attached only in
					// such cases and it could use the natural(Width|Height) and set this.
					getAspectClass( aspectRatio ),
					isPlacing && 'is-placing'
				),
				'data-index': index,
			} )
		} );

	let css = '';
	for ( const [ selector, rules ] of styleMap )
		css = `${ css }${ selector }{${ rules.filter( Boolean ).join(';') }}`;

	const usedBreakpoints = useBreakpoints( attributes.breakpointSet );
	// Write container width queries.
	// Adding --query is just to make it possible to detect the query container matches (hack until 🤞 \`matchContainer\` is a thing).
	for ( const [ query, count ] of usedBreakpoints ) {
		css = `${ css }@container ${ baseClassname( '-i-size' ) } (${ query }) {
			.${ baseClassname( '/liner' ) } {
				--query: '${ query }';
				--upto: ${ count };
			}
		}`;
	}
	// css +=
	// 	`@container ${ baseClassname( '-i-size' ) } ( width < 900px ) {
	// 		#block-${clientId} .${ baseClassname( '/liner' ) } {
	// 			display: block;
	// 		}
	// 	}`
	useStyleOverride( { css } );

	let placehold;
	if ( ! innards )
		placehold = images?.length === 0
			? 'fetchin’ fotos…'
			: el( Placehold, { setAttributes } );

	return el(Fragment, null,
		hasImages && el( Controls, {
			attributes,
			setAttributes,
			isPlacementMode,
			dispatchPlacement
		} ),
		el( Inspector, {
			attributes,
			attributesDefinition: partialBlockType.attributes,
			blockRef,
			clientId,
			setAttributes,
		} ),
		placePopover,
		el( 'div', blockProps, innards
			? el('div', { className: baseClassname( '/liner' ) }, innards)
			: placehold ),
	);
}

const placingInitialState = { isPlacementMode: false, placing: -1 };
/** @type {import('react').Reducer<typeof placingInitialState, Partial<typeof placingInitialState>>} */
const placingReducer = ( state, incoming ) => {
	const nextIsPlacementMode = incoming.isPlacementMode ?? state.isPlacementMode;
	return {
		isPlacementMode: nextIsPlacementMode,
		placing: nextIsPlacementMode ? incoming.placing ?? -1 : -1,
	}
}

/**
 * @param {Object} props
 * @param {( attrs: Partial<BlockAttributes> ) => void } props.setAttributes */
const Placehold = ( { setAttributes } ) => {
	return el(
		MediaPlaceholder,
		/** @type {Parameters<typeof MediaPlaceholder<true>>[0]} */ ( {
			icon,
			// This seems to do nothing but add a className. I’d hoped it might useful
			// as way to append images but the whole placeholder is displayed.
			// isAppender,
			labels: {
				title: partialBlockType.title,
				instructions: 'Drag and drop images, upload, or choose from your library.',
			},
			/**
			 * The @types type is bunk, there’s no `id` on an uploading image.
			 * @param {unknown} selectedImages
			 */
			onSelect: async ( selectedImages ) => {
				const images = await getImageList(
				/** @type {({url: string} & Record<string, *>)[]} selectedImages */(
					selectedImages
				) );
				setAttributes( { images } );
			},
			accept: 'image/*',
			allowedTypes: [ 'image' ],
			multiple: true,
			onError: () => {}, //onUploadError,
			addToGallery: false,
			// disableMediaButtons: hasUploadingImage,
		} ),
		el( Button, {
			onClick: async () => {
				if ( PEXELS_KEY ) setAttributes({ images: [] });
				setAttributes({ images: await getImageList() });
			},
			children: 'Fetch dem fotos…',
		} )
	)
};

/**
 * Gets the breakpoints of a set by id or of the default set if id is falsy.
 * @param {number} [id]
 */
const useBreakpoints = ( id ) => {
	const entityArgs = [ 'arrayer-breakpoint-set', 'breakpointSet' ];
	const breaks = useSelect( $ => {
		if ( ! id ) {
			const records = $( coreDataStore ).getEntityRecords( ...entityArgs );
			const defaultId = $( store ).getDefaultBreakpointSetId();
			id = records?.find( set => set.id === defaultId )?.id;
			if ( ! id ) return [];
		}
		return $( coreDataStore )
			.getEditedEntityRecord( ...entityArgs, id )
			?.breaks;
	}, [ id ] );
	return breaks || [];
}

/**
 * Computes the `grid-row-end` or `grid-column-end` value of an auto-placed grid item.
 *
 * @param {HTMLElement} gridElement
 * @param {HTMLElement} gridItem
 * @param {'Column'|'Row'} crossAxis
 */
const computeAutoPlacement = ( gridElement, gridItem, crossAxis ) => {
	crossAxis = crossAxis.toLowerCase();
	const [ offsetLength, offsetAxis ] = 'column' === crossAxis
			? [ 'offsetWidth', 'offsetLeft' ]
			: [ 'offsetHeight', 'offsetTop' ];
	const { [ offsetAxis ]: length, [ offsetLength ]: from } = gridItem;
	const { getComputedStyle } = gridElement.ownerDocument.defaultView;
	const gridComputeStyle = getComputedStyle( gridElement );
	const gridSize = parseFloat( gridComputeStyle.gridAutoRows );
	/** @? Can gap come back as a % value? If so, this doesn’t account for it. */
	let gap = parseFloat( gridComputeStyle[ `${ crossAxis }-gap` ] );
	if ( Number.isNaN( gap ) ) gap = 0;
	return 1 + Math.round( ( from + length ) / ( gridSize + gap ) );
}

const tiniestGif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Prepares a list of image data for the `images` attribute. If not passed a list from the
 * media library, then either gets images from Pexels if a API key is available or creates
 * some dummy images.
 * 
 * @param {({url: string} & Record<string, *>)[]} [mediaLibraryImageList]
 */
const getImageList = async ( mediaLibraryImageList ) => {
	if ( mediaLibraryImageList ) return mediaLibraryImageList.map(
		( data ) => {
			const { alt, caption, id, link } = data;
			const isUploading = ! ( 'id' in data );
			let height, width, url;
			if ( isUploading ) {
				[ height, width, url ] = [ 333, 333, data.url ];
			}
			// The image was uploaded; `data` has a shape like an attachement post type.
			else if ( 'media_details' in data ) {
				( { height, width, source_url: url } = data.media_details.sizes.full );
			// Existing image; `data` has another shape.
			} else {
				( { height, width, url } = data.sizes.full );
			}
			return {
				alt,
				aspectRatio: width / height,
				caption,
				id,
				link,
				src: url,
			}
		} )

	if ( !PEXELS_KEY ) return Array.from(
		{ length: 28 },
		() => {
			const width = [250, 300, 450, 600, 650][ Math.floor( Math.random() * 5 ) ];
			const height = [250, 300, 450, 600, 650][ Math.floor( Math.random() * 5 ) ];
			return {
				src: tiniestGif,
				style: {
					background: [
						'peachpuff',
						'papayawhip',
						'floralwhite',
						'cornsilk',
						'gainsboro',
						'whitesmoke'
					][ Math.floor( Math.random() * 6 ) ],
					aspectRatio: `${width} / ${height}`,
				},
				aspectRatio: width / height
			}
		}
	);

	const client = window.pexels.createClient( PEXELS_KEY );
	const query = ['winding', 'rolling', 'bokeh'][ Math.floor( Math.random() * 3 ) ];
	const page = Math.ceil(Math.random() * 9);
	// console.log('pexeling', {query, page})
	const { photos } = await client.photos.search({ query, page, per_page: 24 });
	return photos.map(
		( { avg_color, src: { large }, width, height } ) => ( {
			src: large,
			aspectRatio: width / height,
			style: { background: avg_color }
		} )
	)
};
