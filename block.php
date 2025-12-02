<?php

namespace s8\WP\ArrayerBlock;

function version( $path ) {
	WP_DEBUG
		? filemtime( plugin_dir_path( __FILE__ ) . $path )
		: null;
}

/**
 * Registers the block on server.
 */
add_action( 'init', function() {
	register_block_type( __DIR__ );
} );

// add_action( 'admin_init', function () {
// 	add_action( 'enqueue_block_editor_assets', __NAMESPACE__ . '\enqueue_editor_style_of_block' );
// } );

// function enqueue_editor_style_of_block() {
// 	// Enqueues the block’s editor style separately so it can come after the
// 	// wp-components CSS-in-JS and require less specificity hacking.
// 	wp_enqueue_style(
// 		's8-demo-masonry-editor-style',
// 		plugin_dir_url( __FILE__ ) . 'editor.css',
// 		[ 'wp-components' ],
// 		version( 'block.js' )
// 	);
// }
