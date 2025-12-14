import { __ as i18n__, _x as i18n_x } from '@wordpress/i18n';

/** @param {string} string */
export const __ = ( string ) => i18n__( string, 'arrayer' );
/**
 * @param {string} string
 * @param {string} context
 */
export const _x = ( string, context ) => i18n_x( string, context, 'arrayer' );