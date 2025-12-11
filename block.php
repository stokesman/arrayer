<?php
namespace S8\WP\ArrayerBlock;

defined( 'ABSPATH' ) || exit;

use const S8\WP\ArrayerBlock\SLUG;
use const S8\WP\ArrayerBlock\BreakpointSets\{REST_PATHS, OPTIONS_KEY};

function version( $path ) {
	return WP_DEBUG
		? filemtime( plugin_dir_path( __FILE__ ) . $path )
		: false;
}

function src( $path ) {
	return plugins_url( $path, __FILE__ );
}

/**
 * Registers the block on server.
 */
add_action( 'init', function() {
	register_block_type( __DIR__ );
} );

add_action( 'enqueue_block_editor_assets', __NAMESPACE__ . '\ready_modules' );

function ready_modules() {
	// There’s no need to enqueue this as a module (now that the other modules are bundled in).
	// Yet the `script_module_data_{}` filter would have to be converted to `wp_add_inline_script`
	// and for the moment, nah.
	wp_enqueue_script_module(
		SLUG . '-block',
		src( 'build/block.js' ),
		[],
		version( 'build/block.js' )
	);
}

function get_from_dir( $relPath ){
	return file_get_contents( plugin_dir_path( __FILE__ ) . $relPath );
}

add_filter(
	'script_module_data_s8-arrayer-block',
	function ( array $data ): array {
		wp_enqueue_script( 'pexels', plugins_url( 'lib/pexels.js', __FILE__ ), [], '1.4.0' );
		// If pexels-key.php is available its contained key is used to load images from pexels.
		$pexels_file = plugin_dir_path( __FILE__ ) . 'pexels-key.php';
		if ( file_exists( $pexels_file ) ) $pexels_key = get_from_dir( 'pexels-key.php');
		else $pexels_key = 'null';

		$blockType = json_decode( get_from_dir( 'block.json' ) );

		$editor_style_id = generate_block_asset_handle(
			$blockType->name,
			'editorStyle'
		) . '-css';

		$partialBlockType = [];
		foreach ( $blockType as $key => $value )
			if (
				match ( $key ) {
					'name', 'title', 'description', 'attributes', 'supports' => true,
					default => false,
				}
			) $partialBlockType[ $key ] = $value;

		return [
			'editorStyleId'    => $editor_style_id,
			'partialBlockType' => $partialBlockType,
			'pexelsKey'        => $pexels_key,
			'restPaths'        => REST_PATHS,
		];
	}
);

const liner_classname_base = 's8-arrayer/liner';
// These are duplicated in the editor (breakpoint-styler.js) and it’d probably
// be worth sharing this out through the script module data above.
const first_break_gubbins = [
	'display' => 'grid',
	'gap' => 'var(--row-gap) var(--used-column-gap)',
];

/**
 * Escapes special characters in the string for use in CSS selectors or identifiers.
 */
function escapeCss( string $string): string {
	return preg_replace('/([^a-zA-Z0-9_-])/u', '\\\\$1', $string);
}

/**
 * Generates styles the breakpoint set used by the block and queues them in the
 * style engine.
 */
function generate_breakpoint_set_style( $block_attributes ): string {
	['defaultSetId' => $defaultSetId, 'sets' => $sets] = get_option( OPTIONS_KEY, [] );

	// Use the default set id if the block’s is undefined.
	$used_breapoint_set = $block_attributes['breakpointSet'] ?? $defaultSetId;
	// TODO: It seems like a static variable could track already added sets by their id
	// and map to the generated classname modifier so this can return early with that.

	$styles = [];
	$liner_classname_breakpoint_set_modifier = '';
	foreach ($sets as [ 'id' => $id, 'breaks' => $breaks ]) {
		if ( $id !== $used_breapoint_set ) continue;
		$liner_classname_breakpoint_set_modifier =
			    liner_classname_base
			  . "\$breakpointset-$id";
		$selector =
			    '.' . escapeCSS( liner_classname_base )
			  . '.' . escapeCSS( $liner_classname_breakpoint_set_modifier );
		foreach ($breaks as [ $query, $upto ]) {
			$styles[] = [
				'rules_group'  => "@container s8-arrayer-i-size ($query)",
				'selector'     => $selector,
				'declarations' => [ '--upto' => $upto ],
			];
		}
		$first_declarations = &$styles[0]['declarations'];
		$first_declarations = array_merge( $first_declarations, first_break_gubbins );
		break;
	}

	wp_style_engine_get_stylesheet_from_css_rules(
		$styles,
		[ 'context' => 's8-arrayer-block' ]
	);

	return $liner_classname_breakpoint_set_modifier;
}

add_action( 'wp_head', __NAMESPACE__ . '\enqueue_generated_style' );
function enqueue_generated_style() {
	$filter_safe_style_css = fn( $safe_list ) => [ ...$safe_list, 'display' ];
	add_filter('safe_style_css', $filter_safe_style_css);

	// Fetch compiled rules from context store.
	$stylesheet = wp_style_engine_get_stylesheet_from_context(
		's8-arrayer-block'/*,
		// Optimize seems unnecessary for deduplication, though docs say it’s false by default…
		[ 'optimize' => true ]*/
	);

	remove_filter('save_style_css', $filter_safe_style_css);

	$view_style_handle = generate_block_asset_handle( 's8/arrayer', 'style' ) . '-generated';
	if ( ! empty( $stylesheet ) ) {
	    wp_register_style( $view_style_handle, false );
	    wp_add_inline_style( $view_style_handle, $stylesheet );
	    wp_enqueue_style( $view_style_handle );
	}
}
