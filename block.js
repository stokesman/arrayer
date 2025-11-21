( ( wp ) => {
const { registerBlockType } = wp.blocks;
const { createElement: el, Fragment, useEffect, useRef, useState } = wp.element;
const { useBlockProps, getSpacingPresetCssVar } = wp.blockEditor;

const BLOCK_NS = 's8/';
const NAME = 'demo-masonry';
// “import” from the block json which has been assigned to the “namespace”.
const {
	title,
	icon,
	description,
	attributes: declaredAttributes,
	supports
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

let Inspector, Controls;
// Dynamically imports the block inspector controls. This is done more for the
// sake of toying with module scripts in WP than anything else. It could offer
// some actual value in sparing resources when the block isn’t used were this
// import put inside the block edit function but not much – it’s not big file.
// Doing this also depends on the enqueued order of the scripts and that order
// would get upset if this editor script were referenced in block.json and
// enqueued in the regular manner.
import( my( 'inspector.js' ) ).then( (module) => {
	({ Inspector, Controls } = module)
} );

registerBlockType( BLOCK_NS + NAME, {
	title,
	icon,
	description,
	attributes: declaredAttributes,
	supports,

	edit: ( { attributes, clientId, setAttributes }) => {
		const [ images, setImages ] = useState();
		const mountedRef = useRef( false );

		// Populates images from Pexels if a API key is available and otherwise some dummy images.
		useEffect( () => {
			// Avoid running twice in when StrictMode is active mostly to avoid making an
			// extraneous request to the Pexels API.
			if ( mountedRef.current ) return;
			mountedRef.current = true;

			if ( !PEXELS_KEY ) {
				setImages( Array.from({ length: 28 }, (v, i) => {
					const width = [250, 300, 450, 600, 650][ Math.floor( Math.random() * 5 ) ];
					const height = [250, 300, 450, 600, 650][ Math.floor( Math.random() * 5 ) ];
					return {
						src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
						style: {
							background: ['mistyrose', 'papayawhip', 'antiquewhite', 'gainsboro', 'cornsilk' ][ Math.floor( Math.random() * 5 ) ],
							aspectRatio: `${width} / ${height}`,
						},
						aspectRatio: width / height
					}
				}))
			} else {
				const client = window.pexels.createClient( PEXELS_KEY );
				const query = ['winding', 'rolling', 'bokeh'][ Math.floor( Math.random() * 3 ) ];
				const page = Math.ceil(Math.random() * 9);
				console.log('pexeling', {query, page})
				client.photos
					.search({ query, page, per_page: 24 })
					.then(({ photos }) => setImages(
						photos.map( ( { src: { large }, width, height } ) => ( {
							src: large,
							aspectRatio: width / height
						} ) ) )
					);
			}
		}, [] );

		const blockProps = useBlockProps( {
			style: getGapStyle( attributes ),
		} );

		let innards = null;
		if ( images ) {
			innards = images.map( ( { src, aspectRatio, style }, index ) => {
				return el( 'img', {
					src,
					style,
					alt: '',
					key: index,
					className: getAspectClass( aspectRatio ),
				} )
			} );
		}

		return el(Fragment, null,
			el( Controls, { setImages } ),
			el( Inspector, {
				attributes,
				clientId,
				setAttributes,
				declaredAttributes,
			} ),
			el('div', blockProps, innards
				? el('div', {className: 'wp-block-s8-demo-masonry/liner'}, innards)
				: 'fetchin’ fotos…' ),
		);
	},
	save: () => null
} );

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