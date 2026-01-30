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

function cls( $suffix ) {
	return "s8-arrayer$suffix";
}

function cN( ...$names ) {
	return implode( ' ', array_filter( $names, fn( $name ) => ! empty( $name ) ) );
}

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

/**
 * Generates a unique id.
 */
function get_id() {
	static $render_count = 0;
	$id = "s8-arrayer-$render_count";
	$render_count++;
	return $id;
}

/**
 * @param array<string, string|numeric> $list
 */
function stringify_css_declarations( $list ) {
	$compiled_style = '';
	foreach( $list as $p => $v ) $compiled_style .= "$p:$v;";
	return $compiled_style;
}

enum LinkAttributeValue: string {
	case None = 'none';
	case Attachment = 'attachment';
	case Media = 'media';
	case Lightbox = 'lightbox';

	/**
	 * @return callable(ItemRenderArgs, int, int):Array{string,string}|string
	 */
	public function get_item_renderer() {
		return match ($this) {
			self::Lightbox                => 'S8\WP\ArrayerBlock\item_with_lightbox',
			self::Media, self::Attachment => 'S8\WP\ArrayerBlock\item_linked',
			default                       => 'S8\WP\ArrayerBlock\item_plain',
		};
	}
}

/** @phpstan-type CSSDeclarations array<string, string|numeric> */

/**
 * @phpstan-type ArrayerItem array{
 *     src: string,
 *     aspectRatio: float,
 *     style?: CSSDeclarations,
 *     link?: string,
 * }
 */

/**
 * @phpstan-type Attributes array{
 *     anchor?: string,
 *     breakpointSet?: int,
 *     gap: array{ usePadding:boolean, values: array{string|null, string|null }},
 *     images?: list<ArrayerItem>,
 *     linkTo: 'none'|'attachment'|'media'|'lightbox',
 *     method: 'biaxial'|'columnar',
 *     style?: array<string, array>,
 * }
 */

/**
 * @phpstan-type ItemRenderArgs array{
 *     aspect_class: string,
 *     declarations: CSSDeclarations,
 *     link?: string,
 *     src: string,
 * }
 */

/**
 * @param ItemRenderArgs $args
 * @param int $index
 * @param int $block_id
 * @return array{string,string}
 */
function item_with_lightbox($args, $index, $block_id) {
	['aspect_class' => $aspect_class, 'declarations' => $declarations, 'src' => $src] = $args;
	$id = "$block_id-$index";
	$open_btn_class = cN($aspect_class, cls('LB_open'));
	$dialog_class = cls('LB');
	$close_btn_class = cls('LB_close');
	$content_class = cls('LB_content');
	// Pull background out to apply as a CSS variable. This four-step process
	// is probably overkill compared to having $args['style'] be already
	// stringified and just doing string replacement.
	$declarations += [ 'background' => '' ];
	[ 'background' => $background ] = $declarations;
	$declarations = array_diff_key($declarations, [ 'background' => true ]);
	$style = "--gc:$background" . stringify_css_declarations( $declarations );
	return [
		<<<HTML
		<button aria-label="Enlarge" class="$open_btn_class" command="show-modal" commandfor="$id" style="$style">
			<img src="$src">
		</button>
		HTML,
		<<<HTML
		<dialog id="$id" class="$dialog_class" style="$style" closedby="any">
			<button class="$close_btn_class" autofocus command="close" commandfor="$id">Close</button>
			<img class="$content_class" src="$src">
		</dialog>
		HTML,
	];
}

/**
 * @param ItemRenderArgs $args
 * @param int $index
 * @param int $block_id
 * @return string
 */
function item_linked($args, $index, $block_id) {
	// Just in case the image doesn’t have a link, which applies for
	// dev/testing images (from pexels or the dummies).
	$args += ['link' => ''];
	// TODO: It seems the link wouldn’t be the same for attachment and media but some
	// images don’t seem to have attachment pages anyway…
	['aspect_class' => $aspect_class, 'declarations' => $declarations, 'src' => $src, 'link' => $link] = $args;
	$style = stringify_css_declarations($declarations);
	return <<<HTML
	<a class="$aspect_class" href="$link" style="$style">
		<img src="$src">
	</a>
	HTML;
}

/**
 * @param ItemRenderArgs $args
 * @param int $index
 * @param int $block_id
 * @return string
 */
function item_plain($args, $index, $block_id) {
	['aspect_class' => $aspect_class, 'declarations' => $declarations, 'src' => $src] = $args;
	$style = stringify_css_declarations($declarations);
	return <<<HTML
	<img src="$src" class="$aspect_class" style="$style">
	HTML;
}

/**
 * @param Attributes $attributes
 */
function get_gap_style( $attributes ): string {
	$attributes += [ 'style' => [] ];
	[ 'gap' => $gap, 'style' => $style ] = $attributes;
	$gapValues = array_map(
		fn( $v ) => $v === '0' ? '0px' : $v,
		$gap['usePadding']
			? [
				$style['spacing']['padding']['top'] ?? '',
				$style['spacing']['padding']['left'] ?? '',
			  ]
			: $gap['values']
	);
	[ $row, $column ] = $gapValues;
	$gap_css = '';
	if ( $row || $column ) {
		// Convert potential presets to CSS variables by hackishly telling the style engine
		// they are for the spacing->padding.
		$faux_gap_styles = wp_style_engine_get_styles(
			[ 'spacing' => [ 'padding' => [ 'top' => $row, 'left' => $column ] ] ]
		);
		['padding-top' => $_row, 'padding-left' => $_column ] =
			$faux_gap_styles['declarations'] ?? [ 'padding-top' => '', 'padding-left' => '' ];
		// TODO: prolly want to return these for combining into the styles that are generated
		// in generate_breakpoint_set_style and write them out in a single call to
		// wp_style_engine_get_stylesheet_from_css_rules.
		$gap_styles = [ '--row-gap' => $_row, '--column-gap' => $_column ];
		$gap_css = stringify_css_declarations($gap_styles);
	}
	return $gap_css;
}

const aspect_options = [
	'0.60' => 'narrowest',
	'0.70' => 'narrow',
	'1.00' => 'square',
	'1.42' => 'wide',
	'1.55' => 'widest',
];

/** @param float $ratio */
function get_aspect_class( $ratio ) {
	[
		$narrowest,
		$narrow,
		$square,
		$wide,
		$widest,
	] = array_keys( aspect_options );
	$key = match ( $ratio ) {
		min( $narrowest, $ratio ) => $narrowest,
		min( $narrow, $ratio ) => $narrow,
		max( $widest, $ratio ) => $widest,
		max( $wide, $ratio ) => $wide,
		default => $square,
	};
	return aspect_options[$key];
};
