import {
	MediaPlaceholder,
	useBlockProps,
	useStyleOverride,
} from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { useRef } from '@wordpress/element';
import { Controls, Inspector } from 's8-arrayer-inspector';
import { store } from 's8-arrayer-store';
import styles from './editor.module.css';
import icon from './icon.jsx';
import {
	ALLOWED_MEDIA_TYPES,
	baseClassname,
	cN,
	cS,
	getAspectClass,
	getBreakpointSetModifierClassName,
	getGapStyle,
	LINK_TO_ATTACHMENT,
	LINK_TO_LIGHTBOX,
	LINK_TO_MEDIA,
	LINK_TO_NONE,
} from './misc.js';
import { usePlacementMode } from './placement-mode.jsx';

/** @import { CSSProperties, MouseEventHandler } from "react" */
/** @import { BlockAttributes, BlockEditProps, BlockScriptModuleData } from "$types" */
/** @import { ItemPlacingProps } from './placement-mode.jsx' */

/** @type {BlockScriptModuleData['partialBlockType']} */
let partialBlockType;

/** @type {string=} */
let PEXELS_KEY;

/** @param {BlockScriptModuleData} data */
export default (data) => {
	({ partialBlockType } = data);
	// biome-ignore lint/suspicious/noAssignInExpressions: OCD but assigning in the expression allows the cleanest dead code elimination.
	'0' === process.env.IS_BUILD && (PEXELS_KEY = data.pexelsKey);
	return Edit;
};

/**
 * @param {BlockEditProps<BlockAttributes>} props
 */
const Edit = ({ attributes, clientId, isSelected, setAttributes }) => {
	const { images, method, breakpointSet, linkTo } = attributes;
	const hasImages = images && images.length > 0;
	const linerSelector = cS(baseClassname('/liner'));
	const {
		state: { isActive: isPlacementMode, placing },
		dispatch: dispatchPlacement,
		bindItem,
		itemPopover: placePopover,
	} = usePlacementMode(attributes, setAttributes, linerSelector);
	const blockRef = useRef(/** @type {HTMLElement?} */ (null));
	const blockProps = useBlockProps({
		ref: blockRef,
		className: `method-${method}`,
		style: getGapStyle(attributes),
	});
	let items = null;
	let dialogs = null;
	let blockControls;
	const styleMap = new Map();
	if (hasImages) {
		items = [];
		dialogs = [];
		for (let index = 0; index < images.length; index++) {
			const { src, aspectRatio, link, style = {} } = images[index];
			const { gridRowEnd, gridColumnEnd, ...restStyle } = style;
			if (gridRowEnd || gridColumnEnd)
				styleMap.set(`#block-${clientId} ${linerSelector} > :nth-of-type(${index + 1})`, [
					gridRowEnd && `grid-row-end:${gridRowEnd}`,
					gridColumnEnd && `grid-column-end:${gridColumnEnd}`,
				]);
			const className = cN(
				// If the image is uploading aspectRatio won’t be accurate. For the
				// sake of polish, perhaps a ref effect could be attached only in
				// such cases and it could use the natural(Width|Height) and set this.
				getAspectClass(aspectRatio),
				linkTo === LINK_TO_LIGHTBOX && baseClassname('LB_open'),
			);
			const getItem = getItemRenderer(linkTo);
			let item = getItem(
				{
					className,
					link,
					src,
					style: restStyle,
					placingProps: bindItem?.(index),
				},
				index,
				`arrayer-${clientId}`,
			);
			let dialog;
			if (Array.isArray(item)) {
				[item, dialog] = item;
				dialogs.push(dialog);
			}
			items.push(item);
		}
		blockControls = (
			<Controls
				attributes={attributes}
				setAttributes={setAttributes}
				isPlacementMode={isPlacementMode}
				dispatchPlacement={dispatchPlacement}
				onMediaReplace={(selectedItems) =>
					setAttributes({ images: getImageList(selectedItems) })
				}
			/>
		);
	}
	let css = '';
	for (const [selector, rules] of styleMap)
		css = `${css}${selector}{${rules.filter(Boolean).join(';')}}`;
	useStyleOverride({
		css,
	});
	const linerClassname = baseClassname('/liner');
	const defaultBreakpointSetId = useSelect(
		($) => $(store).getDefaultBreakpointSetId(),
		[],
	);
	const linerClassnameModifier = getBreakpointSetModifierClassName(
		linerClassname,
		breakpointSet ?? defaultBreakpointSetId,
	);
	let innards;
	if (!items)
		innards = [
			// Dev-only message for when Pexels images are being fetched. If/when it’s possible
			// to removing all images, this would need a separate condition to not falsly show.
			'0' === process.env.IS_BUILD && images?.length === 0 ? (
				'fetchin’ fotos…'
			) : (
				<Placehold setAttributes={setAttributes} />
			),
		];
	else
		innards = [
			<div
				className={cN(
					linerClassname,
					linerClassnameModifier,
					isPlacementMode && styles.$placementMode,
					!isSelected && styles.$static,
				)}
			>
				{items}
			</div>,
			...(dialogs && dialogs),
		];
	return (
		<>
			{blockControls}
			<Inspector
				attributes={attributes}
				attributesDefinition={partialBlockType.attributes}
				blockRef={blockRef}
				clientId={clientId}
				setAttributes={setAttributes}
			/>
			{placePopover}
			<div {...blockProps}>{...innards}</div>
		</>
	);
};

/**
 * @typedef ItemProps
 * @property {string} className
 * @property {ItemPlacingProps} [placingProps]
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
const itemPlain = ({ placingProps, className, src, style }, index) => (
	<img
		src={src}
		style={style}
		alt=""
		key={index}
		className={className}
		{...placingProps}
	/>
);

/** @type {ItemRenderer} */
const itemLinked = ({ placingProps, className, src, style, link }, index) => {
	/** @type {MouseEventHandler<HTMLAnchorElement>} */
	const obstructNavigation = (event) => event.preventDefault();
	if (placingProps) {
		const { onClick: placingOnClick } = placingProps;
		/** @type {MouseEventHandler<HTMLAnchorElement>} */
		placingProps.onClick = (event) => {
			obstructNavigation(event);
			placingOnClick(event);
		};
	}
	return (
		<a
			className={className}
			key={index}
			href={link}
			style={style}
			{...(placingProps ? placingProps : { onClick: obstructNavigation })}
		>
			<img src={src} alt="" />
		</a>
	);
};

/** @type {ItemRenderer} */
const itemWithLightbox = ({ placingProps, className, src, style }, index, blockId) => {
	const id = `${blockId}-item-${index}`;
	return [
		<button
			className={className}
			key={index}
			{...(!placingProps && { command: 'show-modal', commandfor: id })}
			style={style}
			{...placingProps}
		>
			<img src={src} alt="" />
		</button>,
		<dialog
			className={baseClassname('LB')}
			id={id}
			key={index}
			style={{ '--gc': style.background }}
			closedby="any"
		>
			<button
				type="button"
				className={baseClassname('LB_close')}
				command="close"
				commandfor={id}
			>
				Close
			</button>
			<img className={baseClassname('LB_content')} src={src} alt="" />
		</dialog>,
	];
};
const linkTypeToRendererMap = {
	[LINK_TO_NONE]: itemPlain,
	[LINK_TO_ATTACHMENT]: itemLinked,
	[LINK_TO_MEDIA]: itemLinked,
	[LINK_TO_LIGHTBOX]: itemWithLightbox,
};

/** @param {keyof typeof linkTypeToRendererMap} linkTo */
const getItemRenderer = (linkTo) =>
	linkTypeToRendererMap[linkTo in linkTypeToRendererMap ? linkTo : LINK_TO_NONE];

/**
 * @param {Object} props
 * @param {( attrs: Partial<BlockAttributes> ) => void } props.setAttributes */
const Placehold = ({ setAttributes }) => {
	return (
		<MediaPlaceholder
			icon={icon}
			labels={{
				title: partialBlockType.title,
				instructions: 'Drag and drop images, upload, or choose from your library.',
			}}
			onSelect={(selectedImages) => {
				const images = getImageList(
					/** @type {({url: string} & Record<string, *>)[]} selectedImages */
					selectedImages,
				);
				setAttributes({
					images,
				});
			}}
			accept="image/*"
			allowedTypes={ALLOWED_MEDIA_TYPES}
			multiple={true}
			onError={() => {}}
			addToGallery={false}
		>
			{/* Dev-only button for quick image population.
			    @ts-expect-error – MediaPlaceholder’s type falsly says it doesn’t accept children.*/}
			{'0' === process.env.IS_BUILD && (
				<Button
					onClick={async () => {
						// Immediately set images attribute so the placeholder isn’t shown.
						if (PEXELS_KEY) setAttributes({ images: [] });
						getDummyImageList &&
							setAttributes({
								images: await getDummyImageList(),
							});
					}}
					children="Fetch dem fotos…"
				/>
			)}
		</MediaPlaceholder>
	);
};

/**
 * Prepares a list of image data for the `images` attribute. If not passed a list from the
 * media library, then either gets images from Pexels if a API key is available or creates
 * some dummy images.
 *
 * @param {({url: string} & Record<string, *>)[]} mediaLibraryImageList
 */
const getImageList = (mediaLibraryImageList) =>
	mediaLibraryImageList.map((data) => {
		const { alt, caption, id, link } = data;
		const isUploading = !('id' in data);
		let height, width, url;
		if (isUploading) {
			[height, width, url] = [333, 333, data.url];
		}
		// The image was uploaded; `data` has a shape like an attachement post type.
		else if ('media_details' in data) {
			({ height, width, source_url: url } = data.media_details.sizes.full);
		}
		// Existing image; `data` has another shape.
		else {
			({ height, width, url } = data.sizes.full);
		}
		return {
			alt,
			aspectRatio: width / height,
			caption,
			id,
			link,
			src: url,
		};
	});

/** @typedef {ReturnType< typeof getImageList >[0]} ImageListItem */
/** @typedef {Pick< ImageListItem, 'src' | 'aspectRatio' > & { style: CSSProperties }} DummyImageListItem  */

/**
 * Dev-only – populates dummy images in the block.
 * @type {(() => Promise< DummyImageListItem[] >) | false}
 */
const getDummyImageList =
	'0' === process.env.IS_BUILD &&
	(async () => {
		if (!PEXELS_KEY) {
			const tiniestGif =
				'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
			return Array.from(
				{
					length: 28,
				},
				() => {
					const width = [250, 300, 450, 600, 650][Math.floor(Math.random() * 5)];
					const height = [250, 300, 450, 600, 650][Math.floor(Math.random() * 5)];
					return {
						src: tiniestGif,
						style: {
							background: [
								'peachpuff',
								'papayawhip',
								'floralwhite',
								'cornsilk',
								'gainsboro',
								'whitesmoke',
							][Math.floor(Math.random() * 6)],
							aspectRatio: `${width} / ${height}`,
						},
						aspectRatio: width / height,
					};
				},
			);
		}

		const client = window.pexels.createClient(PEXELS_KEY);
		const query = ['winding', 'rolling', 'bokeh'][Math.floor(Math.random() * 3)];
		const page = Math.ceil(Math.random() * 9);
		// console.log('pexeling', {query, page})
		const { photos } = await client.photos.search({
			query,
			page,
			per_page: 24,
		});
		return photos.map(({ avg_color, src: { large }, width, height }) => ({
			src: large,
			aspectRatio: width / height,
			style: {
				background: avg_color,
			},
		}));
	});
