( ( wp ) => {
const { registerBlockType } = wp.blocks;
const { Button, Placeholder } = wp.components;
const { store: coreDataStore } = wp.coreData;
const { useSelect } = wp.data;
const { createElement: el, Fragment, useReducer, useRef } = wp.element;
const { useBlockProps, getSpacingPresetCssVar, useStyleOverride } = wp.blockEditor;

const BLOCK_NS = 's8/';
const NAME = 'demo-masonry';
// “import” from the block json which has been assigned to the “namespace”.
const {
	title,
	icon,
	description,
	attributes: declaredAttributes,
	supports,
} = window[BLOCK_NS][NAME];

// `my` is just an import helper that prepends the plugin url on the passed string.
const { my } = window[BLOCK_NS];

const PEXELS_KEY = window[BLOCK_NS]['pexelsKey'];

const mapAspects = {
	'0.60': 'narrowest',
	'0.70': 'narrow',
	'1.00' : 'square',
	'1.42': 'wide',
	'1.55' : 'widest',
};
const [ narrowest, narrow, square, wide, widest ] = Object.keys( mapAspects ).map( parseFloat );
const getAspectClass = ratio => {
	const doit = () => {
		if ( Math.min( narrowest, ratio ) === ratio ) return narrowest;
		if ( Math.min( narrow, ratio ) === ratio ) return narrow;
		if ( Math.max( widest, ratio ) === ratio ) return widest;
		if ( Math.max( wide, ratio ) === ratio ) return wide;
		return square;
	}
	const value = doit();
	const key = value.toPrecision( value < 1 ? 2 : 3 );
	// console.log(mapAspects[ key ], ' - ', {ratio, key})
	return mapAspects[ key ];
};

let Inspector, Controls, PlacingPopover;
let store;
import( my( 'store.js' ) ).then( ( module ) => {
	( { store } = module );
	window['s8/']['demo-masonry'].store = store;

	import( my( 'inspector.js' ) ).then( (module) => {
		({ Inspector, Controls, PlacingPopover } = module)
	} );

	init();
} );

// Thanks to this depending on the store which is imported dynamically it has to
// wait for the store to load. TODO: add build system and obviate this…
const init = () => registerBlockType( BLOCK_NS + NAME, {
	title,
	icon,
	description,
	attributes: declaredAttributes,
	supports,

	edit: ( { attributes, clientId, setAttributes } ) => {
		const { images, method } = attributes;
		const hasImages = images?.length > 0;

		const [ { isPlacementMode, placing }, dispatchPlacement ] = useReducer(
			( state, incoming ) => {
				const nextIsPlacementMode = incoming.isPlacementMode ?? state.isPlacementMode;
				return {
					isPlacementMode: nextIsPlacementMode,
					placing: nextIsPlacementMode ? incoming.placing ?? "-1" : "-1",
				}
			},
			{ isPlacementMode: false, placing: "-1" }
		);

		const placePopoverRef = useRef();

		let imagePlacementProps = false,
		    placePopover;
		if ( isPlacementMode ) {
			const setItemStyle = ( style ) => {
				const itemData = images.at( placing );
				const nextStyle = {};
				const sharedKeys = new Set( [
					...Object.keys( style ),
					...Object.keys( itemData.style )
				] );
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
				onClick: ( { target } ) => dispatchPlacement( {
					placing:
						'index' in target.dataset &&
						! target.matches( '.is-placing' )
							? target.dataset.index
							: '-1'
				} ),
				...( placing !== '-1' && {
					onKeyDownCapture: ( event ) => {
						const { key, target } = event;
						const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[ key ];
						if ( ! delta ) return;

						event.preventDefault();
						const crossAxis = /L|R/.test( key ) ? 'Column' : 'Row';
						const { getComputedStyle } = target.ownerDocument.defaultView;
						const place = `grid${ crossAxis }End`;
						const span = `grid${ crossAxis }Start`;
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
				const isPlacing = placing === `${ index }`;
				return el( 'img', {
					src,
					style: restStyle,
					alt: '',
					key: index,
					ref: isPlacing ? placePopoverRef.current : null,
					className: cN(
						getAspectClass( aspectRatio ),
						isPlacing && 'is-placing'
					),
					'data-index': index,
				} )
			} );

		let css = '';
		for ( [ selector, rules ] of styleMap )
			css = `${ css }${ selector }{${ rules.filter( Boolean ).join(';') }}`;

		// const { breaks: usedBreakpoints } = useSelect(
		// 	$ => $( store ).getBreakpointSet( attributes.breakpointSet ),
		// 	[]
		// );
		const usedBreakpoints = useBreakpoints( attributes.breakpointSet );
		// Write container width queries.
		// Adding --query is just to make it possible to detect the query container matches (hack until 🤞 \`matchContainer\` is a thing).
		for ( [ query, count ] of usedBreakpoints ) {
			css = `${ css }@container gridonkadonk (${ query }) {
				.wp-block-s8-demo-masonry\\/liner{
					--query: '${ query }';
					--upto: ${ count };
				}
			}`;
		}
		// css +=
		// 	`@container gridonkadonk ( width < 900px ) {
		// 		#block-${clientId} .wp-block-s8-demo-masonry\\/liner {
		// 			display: block;
		// 		}
		// 	}`
		useStyleOverride( { css } );

		let placehold;
		if ( ! innards )
			placehold = images?.length === 0
				? 'fetchin’ fotos…'
				: Placehold( { setAttributes } );

		return el(Fragment, null,
			hasImages && el( Controls, {
				attributes,
				setAttributes,
				isPlacementMode,
				dispatchPlacement
			} ),
			el( Inspector, {
				attributes,
				blockRef,
				clientId,
				setAttributes,
			} ),
			placePopover,
			el( 'div', blockProps, innards
				? el('div', { className: 'wp-block-s8-demo-masonry/liner' }, innards)
				: placehold ),
		);
	},
	save: ( { attributes, attributes: { images, method } } ) => {
		if ( ! images?.length > 0 ) return null;

		const styleMap = new Map();
		const innards = images.map( ( { src, aspectRatio, style = {} }, index ) => {
			const { gridRowEnd, gridColumnEnd, ...restStyle } = style;
			if ( gridRowEnd || gridColumnEnd )
				styleMap.set(
					`:scope .wp-block-s8-demo-masonry\\/liner img:nth-of-type(${ index + 1 })`,
					[
						gridRowEnd && `grid-row-end:${ gridRowEnd }`,
						gridColumnEnd && `grid-column-end:${ gridColumnEnd }`
					]
				);
			return el( 'img', {
				src,
				style: restStyle,
				alt: '',
				key: index,
				className: getAspectClass( aspectRatio ),
			} )
		} );
		let css = '';
		for ( [ selector, rules ] of styleMap )
			css = `${ css }${ selector }{${ rules.filter( Boolean ).join(';') }}`;
		return el(
			'div',
			useBlockProps.save( {
				className: `method-${ method }`,
				style: getGapStyle( attributes )
			} ),
			el( 'div', { className: 'wp-block-s8-demo-masonry/liner' }, innards),
			css && el( 'style', null, css )
		);
	}
} );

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

const Placehold = ( { setAttributes } ) => {
	return el(
		Placeholder,
		{
			icon,
			label: 'Gridonkadonk/Masonrico/Onry',
			instructions: 'Get ya some fotos…',
		},
		el( Button, {
			onClick: async () => {
				if ( PEXELS_KEY ) setAttributes({ images: [] });
				setAttributes({ images: await getImages() });
			},
			children: 'Fetch dem fotos…',
		} )
	)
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

const cN = ( ...names ) => names.filter( Boolean ).join( ' ' );

const tiniestGif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// Populates images from Pexels if a API key is available and otherwise some dummy images.
const getImages = async () => {
	if ( !PEXELS_KEY ) return Array.from(
		{ length: 28 },
		(v, i) => {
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
	console.log('pexeling', {query, page})
	const { photos } = await client.photos.search({ query, page, per_page: 24 });
	return photos.map(
		( { avg_color, src: { large }, width, height } ) => ( {
			src: large,
			aspectRatio: width / height,
			style: { background: avg_color }
		} )
	)
};

const getGapStyle = ( { gap, style = {} } ) => {
	const gapValues = gap.usePadding
		? [ style.spacing?.padding.top, style.spacing?.padding.left ]
		: gap.values;
	const [ row, column ] = gapValues.map(
		v => v === '0' ? '0px' : getSpacingPresetCssVar( v )
	);
	return { '--row-gap': row, '--column-gap': column }
}

} )( window.wp );