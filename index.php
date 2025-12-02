<?php
/**
 * Plugin Name: Arrayer Block
 * Description: Array images in masonry-like splendor with zero front-end JavaScript.
 * Version: 0.1.0
 */

namespace S8\WP\ArrayerBlock;

require_once plugin_dir_path( __FILE__ ) . 'breakpoint-sets.php';
require_once plugin_dir_path( __FILE__ ) . 'block.php';

register_activation_hook( __FILE__, __NAMESPACE__ . '\BreakpointSets\activate' );
register_deactivation_hook( __FILE__, __NAMESPACE__ . '\BreakpointSets\deactivate' );

function jsAssignments( $assignments ){
	$ns = '"s8/"';
	ob_start();
	?>
	if ( ! (<?= $ns ?> in window ) ){
		window[<?= $ns ?>] = {};
	}
	<?php
	foreach ($assignments as $prop_name => $jsonString ) {
		?>
		window[<?= $ns ?>]['<?= $prop_name ?>'] = <?= $jsonString ?>;
		<?php
	}
	return ob_get_clean();
}

function get_from_dir( $relPath ){
	return file_get_contents( plugin_dir_path( __FILE__ ) . $relPath );
}

add_action( 'init', function() {
	wp_register_script('pexels', plugins_url( 'lib/pexels.js', __FILE__ ), [], '1.4.0' );
} );

add_action( 'enqueue_block_editor_assets', function() {
	// If pexels-key.php is available its contained key is used to load images from pexels.
	$pexels_file = plugin_dir_path( __FILE__ ) . 'pexels-key.php';
	if ( file_exists( $pexels_file ) ) $pexels_key = get_from_dir( 'pexels-key.php');
	else $pexels_key = 'null';

	$here = plugin_dir_url( __FILE__ );

	$editor_script_handle = generate_block_asset_handle( 's8/demo-masonry', 'editorScript' );
	$editor_style_handle = generate_block_asset_handle( 's8/demo-masonry', 'editorStyle' );
	// Assigns js globals for later script access.
	wp_add_inline_script(
		$editor_script_handle,
		jsAssignments( [
			'demo-masonry' => get_from_dir( 'block.json' ),
			'pexelsKey'    => $pexels_key,
			'my'           => "( path ) => `$here\${path}`",
			'restPaths'    => wp_json_encode( BreakpointSets\REST_PATHS ),
		] ),
		'before'
	);
	// Moves the editor style to the body so less specificity hacks are required
	// for the styles to have precedence over wp-components CSS-in-JS styles.
	wp_add_inline_script(
		$editor_script_handle,
		<<<JS
			window.addEventListener('load', () => {
				document.body.appendChild(
					document.getElementById( '$editor_style_handle-css' )
				)
			})
		JS
	);
}, 1000 );
