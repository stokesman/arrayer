import { getSpacingPresetCssVar } from '@wordpress/block-editor';
import { customLink, fullscreen, image, linkOff, } from '@wordpress/icons';
import { __, _x } from './i18n.js';

/** @import {BlockAttributes} from "$types" */

export const ALLOWED_MEDIA_TYPES = ['image'];
export const LINK_TO_NONE = 'none';
export const LINK_TO_MEDIA = 'media';
export const LINK_TO_LIGHTBOX = 'lightbox';
export const LINK_TO_ATTACHMENT = 'attachment';

export const LINK_OPTIONS = [
	{
		icon: customLink,
		label: __( 'Link images to attachment pages' ),
		value: LINK_TO_ATTACHMENT,
	},
	{
		icon: image,
		label: __( 'Link images to media files' ),
		value: LINK_TO_MEDIA,
	},
	{
		icon: fullscreen,
		label: __( 'Enlarge on click' ),
		value: LINK_TO_LIGHTBOX,
		infoText: __( 'Scale images with a lightbox effect' ),
	},
	{
		icon: linkOff,
		label: _x( 'None', 'Media item link option' ),
		value: LINK_TO_NONE,
	},
];

const mapAspects = /** @type {const} */ ( {
	'0.60': 'narrowest',
	'0.70': 'narrow',
	'1.00': 'square',
	'1.42': 'wide',
	'1.55': 'widest',
} );

const [ narrowest, narrow, square, wide, widest ] =
	/** @type{(keyof typeof mapAspects)[]} */(Object.keys( mapAspects ));

/** @param {number} ratio */
export const getAspectClass = ratio => {
	let key;
	if ( Math.min( parseFloat(narrowest), ratio ) === ratio ) key = narrowest;
	if ( Math.min( parseFloat(narrow), ratio ) === ratio ) key = narrow;
	if ( Math.max( parseFloat(widest), ratio ) === ratio ) key = widest;
	if ( Math.max( parseFloat(wide), ratio ) === ratio ) key = wide;
	return mapAspects[ key || square ];
};

/**
 * Poor man’s classname joiner.
 *
 * @param {unknown[]} names
 */
export const cN = ( ...names ) => names.filter( Boolean ).join( ' ' );

/**
 * @param {unknown} value
 * @return {value is string}
 */
const isNonEmptyString = ( value ) => {
    return typeof value === 'string' && value !== '';
}

/**
 * Joins names into a classname selector.
 *
 * @param {unknown[]} names
 */
export const cS = ( ...names ) => {
	return `.${ names.filter( isNonEmptyString ).map( CSS.escape ).join( '.' ) }`
};

/** @return {`s8-arrayer${string}`} */
export const baseClassname = ( suffix = '' ) => `s8-arrayer${ suffix }`;

/**
 * @param {string} base
 * @param {number} setId
 */
export const getBreakpointSetModifierClassName = ( base, setId ) =>
	setId ? `${ base }$breakpointset-${ setId }` : '';


/** @param {BlockAttributes} attributes */
export const getGapStyle = ( { gap, style = {} } ) => {
	const gapValues = gap.usePadding
		? [ style.spacing?.padding.top, style.spacing?.padding.left ]
		: gap.values;
	const [ row, column ] = gapValues.map(
		v => v === '0' ? '0px' : getSpacingPresetCssVar( v )
	);
	return { '--row-gap': row, '--column-gap': column }
}
