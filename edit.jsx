// External
import { MediaPlaceholder, useBlockProps, useStyleOverride } from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { createElement as el, Fragment, useRef } from '@wordpress/element'
// Internal
import { Controls, Inspector } from 's8-arrayer-inspector';
import { store } from 's8-arrayer-store';
import styles from './editor.module.css';
import icon from './icon.jsx';

import {
	baseClassname,
	cN,
	cS,
	getAspectClass,
	getBreakpointSetModifierClassName,
	getGapStyle,
	LINK_TO_ATTACHMENT,
	LINK_TO_LIGHTBOX,
	LINK_TO_MEDIA,
	LINK_TO_NONE
} from './misc.js';
import { usePlacementMode } from './placement-mode.jsx';

/** @import {CSSProperties} from "react" */
/** @import {BlockEditProps} from "@wordpress/blocks" */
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
	const { images, method, breakpointSet, linkTo } = attributes;
	const hasImages = images?.length > 0;

	const linerSelector = cS(baseClassname('/liner'));
	const {
		state: { isActive: isPlacementMode, placing },
		dispatch: dispatchPlacement,
		bindItem,
		itemPopover: placePopover,
	} = usePlacementMode( attributes, setAttributes, linerSelector );

	const blockRef = useRef();
	const blockProps = useBlockProps( {
		ref: blockRef,
		className: `method-${ method }`,
		style: getGapStyle( attributes ),
	} );

	let items = null;
	let dialogs = null;
	const styleMap = new Map();
	if ( hasImages ) {
		items = [];
		dialogs = [];
		for ( let index = 0; index < images.length; index++ ) {
			const { src, aspectRatio, link, style = {} } = images[index];
			const { gridRowEnd, gridColumnEnd, ...restStyle } = style;
			if ( gridRowEnd || gridColumnEnd )
				styleMap.set(
					`#block-${clientId} ${linerSelector} > :nth-of-type(${ index + 1 })`,
					[
						gridRowEnd && `grid-row-end:${ gridRowEnd }`,
						gridColumnEnd && `grid-column-end:${ gridColumnEnd }`
					]
				);
			const className = cN(
				// If the image is uploading aspectRatio won’t be accurate. For the
				// sake of polish, perhaps a ref effect could be attached only in
				// such cases and it could use the natural(Width|Height) and set this.
				getAspectClass( aspectRatio ),
				linkTo === LINK_TO_LIGHTBOX && baseClassname('LB_open'),
			);
			const getItem = getItemRenderer( linkTo );
			let item = getItem(
				{
					className,
					link,
					src,
					style: restStyle,
					placingProps: bindItem?.( index ),
				},
				index,
				`arrayer-${ clientId }`,
			);
			let dialog;
			if ( Array.isArray( item ) ) {
				[ item, dialog ] = item;
				dialogs.push( dialog );
			}
			items.push( item );
		};
	}

	let css = '';
	for ( const [ selector, rules ] of styleMap )
		css = `${ css }${ selector }{${ rules.filter( Boolean ).join(';') }}`;
	useStyleOverride( { css } );

	const linerClassname = baseClassname( '/liner' );
	const defaultBreakpointSetId =
		useSelect( $ => $( store ).getDefaultBreakpointSetId(), [] );
	const linerClassnameModifier = getBreakpointSetModifierClassName(
		linerClassname,
		breakpointSet ?? defaultBreakpointSetId
	);

	let innards;
	if ( ! items )
		innards = [ images?.length === 0
			? 'fetchin’ fotos…'
			: el( Placehold, { setAttributes } ) ];
	else
		innards = [
			el(
				'div',
				{
					className: cN(
						linerClassname,
						linerClassnameModifier,
						isPlacementMode && styles.$placementMode
					)
				},
				items
			),
			...( dialogs && dialogs ),
		];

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
		el( 'div', blockProps, ...innards ),
	);
}

/**
 * @typedef ItemProps
 * @property {string} className
 * @property {ReturnType<NonNullable<ReturnType<typeof usePlacementMode>['bindItem']>>} [placingProps]
 * @property {string} src
 * @property {CSSProperties} style
 * @property {string} [link]
 */

/**
 * @callback ItemRenderer
 * @param {ItemProps} itemProps
 * @param {number} index
 * @param {string} blockId
 */

/** @type {ItemRenderer} */
const itemPlain = ({placingProps, className, src, style }, index) => el( 'img', {
	'data-index': index,
	src,
	style,
	alt: '',
	key: index,
	className,
	...placingProps,
} );

/** @type {ItemRenderer} */
const itemLinked = ({ placingProps, className, src, style, link }, index) => {
	/** @param {MouseEvent} event */
	const obstructNavigation = event => event.preventDefault();
	if ( placingProps ) {
		const { onClick: placingOnClick } = placingProps;
		/** @param {MouseEvent & {currentTarget: HTMLElement | null }} event */
		placingProps.onClick = event => {
			obstructNavigation( event );
			placingOnClick( event );
		}
	}
	return el( 'a',
		{
			'data-index': index,
			className,
			key: index,
			href: link,
			style,
			// Avoid navigation.
			...( placingProps
				? placingProps
				: { onClick: obstructNavigation }
			),
		},
		el( 'img', {
			src,
			alt: '',
		} )
	);
}

/** @type {ItemRenderer} */
const itemWithLightbox = ({ placingProps, className, src, style }, index, blockId) => {
	const id = `${blockId}-item-${index}`;
	return [
		el( 'button',
			{
				'data-index': index,
				className,
				key: index,
				// In placement mode, the modal should not open.
				...(
					! placingProps && {
						command: 'show-modal',
						commandfor: id
					}
				),
				style,
				...placingProps,
			},
			el( 'img', {
				src,
				alt: '',
			} )
		),
		el(
			'dialog',
			{ className: baseClassname('LB'), id, key: index },
			el('button', { className: baseClassname('LB_close'), command:'close', commandfor: id }, 'Close' ),
			el('img', { className: baseClassname('LB_content'), src, alt: '', })
		)
	]
};

const linkTypeToRendererMap = {
	[LINK_TO_NONE]: itemPlain,
	[LINK_TO_ATTACHMENT]: itemLinked,
	[LINK_TO_MEDIA]: itemLinked,
	[LINK_TO_LIGHTBOX]: itemWithLightbox,
};

/** @param {keyof typeof linkTypeToRendererMap} linkTo */
const getItemRenderer = ( linkTo ) => linkTypeToRendererMap[
	linkTo in linkTypeToRendererMap
		? linkTo
		: LINK_TO_NONE
];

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
			} 
			// Existing image; `data` has another shape.
			else {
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
