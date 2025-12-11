<?php

use const S8\WP\ArrayerBlock\liner_classname_base;

// Queues style generation for the block’s breakpoint set and gets the classname
// that needs to be set on the liner element for linking up the styling.
$liner_modifier_classname =
	S8\WP\ArrayerBlock\generate_breakpoint_set_style( $attributes );

$tp = new WP_HTML_Tag_Processor( $content );
// Finds the liner element and adds the modifier classname.
if ( $tp->next_tag( array( 'class_name' => liner_classname_base ) ) ) {
	$tp->add_class( $liner_modifier_classname );
}

echo $tp->get_updated_html();
