<?php
/** @phpstan-import-type S8\WP\ArrayerBlock\ItemRenderArgs */
/** @phpstan-import-type S8\WP\ArrayerBlock\Attributes */

/** @var Attributes $attributes */

if (empty($attributes['images'])) return '';

use S8\WP\ArrayerBlock\LinkAttributeValue;
use function S8\WP\ArrayerBlock\{
	escapeCss,
	get_aspect_class,
	get_gap_style,
    get_id,
    stringify_css_declarations
};
use const S8\WP\ArrayerBlock\liner_classname_base;

// Queues style generation for the block’s breakpoint set and gets the classname
// that needs to be set on the liner element for linking up the styling.
$liner_modifier_classname =
	S8\WP\ArrayerBlock\generate_breakpoint_set_style($attributes);

$attributes += ['anchor' => ''];
['anchor' => $anchor, 'images' => $images, 'method' => $method, 'linkTo' => $link_to] = $attributes;

$wrapper_attributes = get_block_wrapper_attributes(
	[
		// At some point, anchor supports will work for dynamic blocks and this hopefully won’t break
		// but will become redundant.
		// https://github.com/WordPress/gutenberg/pull/70995
		'id'    => $anchor,
		'class' => "method-$method",
		'style' => get_gap_style($attributes),
	]
);
// Removes default WP block class attribute prefix.
$wrapper_attributes = str_replace('wp-block-', '', $wrapper_attributes);

// TODO: consider checking settings to disable lightbox despite the block’s setting.
$get_item = LinkAttributeValue::tryFrom($link_to)?->get_item_renderer();
?>

<div <?= $wrapper_attributes ?>>
	<div class="<?= liner_classname_base, ' ', $liner_modifier_classname ?>">
		<?php
		$block_id = empty($anchor) ? get_id() : $anchor;
		$items = [];
		$dialogs = [];
		$CSS_map = [];
		$rules_to_extract = ['gridRowEnd', 'gridColumnEnd'];
		$extract_map = array_flip($rules_to_extract);
		$property_name_map = [
			'gridRowEnd' => 'grid-row-end',
			'gridColumnEnd' => 'grid-column-end'
		];

		foreach ($images as $i => $image) {
			// Ensure the style key exists.
			$image += ['style' => []];
			['aspectRatio' => $aspect, 'style' => $style_rules] = $image;

			// Build an inline style declarations array and extract properties that could
			// depend on container queries for writing into a style tag.
			$inline_styles = [];
			foreach ($style_rules as $property => $value) {
				if (isset($extract_map[$property])) {
					$nth = $i + 1;
					$kebab_property = $property_name_map[$property];
					$selector = ':scope .' . escapeCss(liner_classname_base) . " > :nth-of-type($nth)";
					$CSS_map[$selector][$kebab_property] = $value;
				} else
					$inline_styles[$property] = $value;
			}

			$item_args = [
					'aspect_class' => get_aspect_class($aspect),
					'declarations' => $inline_styles,
					...array_diff_key($image, ['style' => 1, 'aspectRatio' => 1]),
				];
			$item = $get_item($item_args, $i, $block_id);

			if ( is_array( $item ) ) {
				[$item, $dialog] = $item;
				$dialogs[] = $dialog;
			}
			$items[] = $item;
		}

		// TODO: these should be going with styles put through the style engine but also
		// they also need to be associated with a breakpoint in the first place.
		$CSS = '';
		foreach ($CSS_map as $selector => $declarations)
			$CSS .= "$selector {". stringify_css_declarations($declarations) ."}\n";
		?>
		<?= implode("\n", $items) ?>
	</div>
	<?= ! empty($dialogs) ? implode("\n", $dialogs) : '' ?>
	<style>
		<?= $CSS ?>
	</style>
</div>
<?php
