<?php
/**
 * Plugin Name: Arrayer Block
 * Description: Array images in masonry-like splendor with zero front-end JavaScript.
 * Version: 0.1.0
 */

namespace S8\WP\ArrayerBlock;

defined( 'ABSPATH' ) || exit;

const SLUG = 's8-arrayer';

require_once plugin_dir_path( __FILE__ ) . 'breakpoint-sets.php';
require_once plugin_dir_path( __FILE__ ) . 'block.php';

register_activation_hook( __FILE__, __NAMESPACE__ . '\BreakpointSets\activate' );
register_deactivation_hook( __FILE__, __NAMESPACE__ . '\BreakpointSets\deactivate' );
