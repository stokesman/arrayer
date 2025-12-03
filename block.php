<?php
namespace s8\WP\ArrayerBlock;

defined( 'ABSPATH' ) || exit;

use const S8\WP\ArrayerBlock\SLUG;
use const s8\WP\ArrayerBlock\BreakpointSets\REST_PATHS;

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
	$block_script_deps = [
		[ 'id' => SLUG . '-store' ],
		[ 'id' => SLUG . '-inspector' ]
	];
	$inspector_script_deps = [ [ 'id' => SLUG . '-store' ] ];

	wp_register_script_module( SLUG . '-store', src( 'store.js' ) );
	wp_register_script_module( SLUG . '-inspector', src( 'inspector.js' ), $inspector_script_deps );
	wp_enqueue_script_module(
		SLUG . '-block',
		src( 'block.js' ),
		$block_script_deps,
		version( 'block.js' )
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
					'name', 'title', 'icon', 'description', 'attributes', 'supports' => true,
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