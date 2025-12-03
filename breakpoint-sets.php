<?php
namespace S8\WP\ArrayerBlock\BreakpointSets;

defined( 'ABSPATH' ) || exit;

use WP_REST_Request, WP_Error;
use const S8\WP\ArrayerBlock\SLUG;

const OPTIONS_KEY = SLUG . '-breakpoint-sets';
const REST_BASE = SLUG . '/v1';
const REST_PATHS = [
	'breakpointSets' => '/'. REST_BASE . '/breakpoint-sets',
	'defaultBreakpointSetId' => '/' . REST_BASE . '/default-breakpoint-set-id',
];

const PRESET = [
	// `id` properties are required for items treated as “entities” in the block
	// editor and an id value must be greater than 0.
	'defaultSetId' => 1,
	'__auto_id'    => 2,
	'sets'         => [
		[
			'id'     => 1,
			'label'  => 'Two to six (300–1200px)',
			'breaks' => [
				[ "width >= 300px", 2 ],
				[ "width >= 600px", 3 ],
				[ "width >= 900px", 4 ],
				[ "width >= 1200px", 6 ]
			]
		],
		[
			'id'     => 2,
			'label'  => 'Two to three (300–600px)',
			'breaks' => [
				[ "width >= 300px", 2 ],
				[ "width >= 600px", 3 ]
			]
		],
	],
];


/**
 * Populates the option for breakpoint sets with the preset.
 * Sets it to autoload which I’m really not sure about. On the front end it’d be used
 * only on pages rendering an Arrayer block to generate styles. So perhaps the separate
 * DB request on such pages is the right thing to do.
 */
function activate() {
	if ( get_option( OPTIONS_KEY ) === false ) {
		add_option( OPTIONS_KEY, PRESET, '', true );
	} else {
		// On re-activation, set the existing option to autoload again.
		// This requires WordPress 6.4+.
		wp_set_options_autoload( [ OPTIONS_KEY ], true );
	}
}
function deactivate() {
    // This requires WordPress 6.4+.
	wp_set_options_autoload( [ OPTIONS_KEY ], false );
}

add_filter( 'block_editor_rest_api_preload_paths', __NAMESPACE__ . '\block_editor_preload', 10, 2 );
/**
 * Filters the block preload paths to include the breakpoint set data.
 */
function block_editor_preload( $preload_paths, $editor_context ) {
	if ( ! empty( $editor_context->post ) ) {
		$preload_paths[] = REST_PATHS[ 'breakpointSets' ];
		$preload_paths[] = REST_PATHS[ 'defaultBreakpointSetId' ];
	}
	return $preload_paths;
}

/**
 * Loads breakpoint sets from the option.
 */
function load_sets() {
	return get_option( OPTIONS_KEY, [] )[ 'sets' ];
}

/**
 * Saves breakpoint sets in the option.
 */
function save_sets( array $sets ) {
	$value = get_option( OPTIONS_KEY );
	/**
	 * @todo Perhaps $sets should be validated
	 */
	$value[ 'sets' ] = $sets;
	error_log( print_r(['save_sets value' => $value], true) );
	return save_option( $value );
}

/**
 * Saves option.
 * Array keys are whitelisted (i.e. must be keys of PRESET).
 */
function save_option( array $settings ) {
	// Removes any non-allowed indexes before save.
	foreach ( $settings as $key => $setting ){
		if( ! array_key_exists( $key, PRESET ) ){
			unset( $settings[ $key ] );
		}
	}
	return update_option( OPTIONS_KEY, $settings );
}



/* - R E S T   A P I - */

add_action('rest_api_init', function() {
	register_rest_route( REST_BASE, '/default-breakpoint-set-id', [
		[
			'methods'             => 'GET',
			'callback'            => __NAMESPACE__ . '\get_default_set_id',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [],
		],
		[
			'methods'             => 'PUT',
			'callback'            => __NAMESPACE__ . '\put_default_set_id',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [], //$this->get_endpoint_args_for_item_schema( true ),
		],
	] );

	register_rest_route( REST_BASE, '/breakpoint-sets', [
		[
			'methods'             => 'GET',
			'callback'            => __NAMESPACE__ . '\get_sets',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [],
		],
		[
			'methods'             => 'POST',
			'callback'            => __NAMESPACE__ . '\add_new_set',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [], //$this->get_endpoint_args_for_item_schema( true ),
		],
	] );

	register_rest_route( REST_BASE, '/breakpoint-sets' . '/(?P<id>[\d]+)', [
		[
			'methods'             => 'GET',
			'callback'            => __NAMESPACE__ . '\get_sets',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [],
		],
		[
			'methods'             => \WP_REST_Server::EDITABLE,
			'callback'            => __NAMESPACE__ . '\modify_set',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [],
		],
		[
			'methods'             => 'DELETE',
			'callback'            => __NAMESPACE__ . '\delete_set',
			'permission_callback' => __NAMESPACE__ . '\permissions',
			'args'                => [
				'force' => [
					'default' => false,
				],
			],
		]
	] );
});



/**
 * Permissions callback for all operations.
 */
function permissions() {
	return current_user_can( 'manage_options' );
}

/**
 * GET callback for the default breakpoint set (id).
 */
function get_default_set_id() {
	return rest_ensure_response( get_option( OPTIONS_KEY )[ 'defaultSetId' ] );
}

/**
 * PUT callback for setting the default breakpoint set (id).
 */
function put_default_set_id( WP_REST_Request $request ) {
	$default_id = $request->get_json_params();
	$value = get_option( OPTIONS_KEY );
	$value[ 'defaultSetId' ] = $default_id;

	$did_save = save_option( $value );
	if ( $did_save ) {
		return rest_ensure_response( $value[ 'defaultSetId' ] );
	} else {
		$route = $request->get_route();
		$method = $request->get_method();
		return rest_ensure_response(
			new WP_Error(
				'save_failure',
				"Failed $method to '$route'.",
				$default_id,
			)
		);
	}
}

/**
 * Helper for callbacks that find a breakpoint set by id.
 */
function not_found_set( $id ) {
	return rest_ensure_response( new WP_Error(
		'not_found',
		'Breakpoint set not found.',
		[ 'status' => 404, 'requested' => $id ]
	) );
}

/**
 * POST callback to add a new breakpoint set.
 */
function add_new_set() {
	$value = get_option( OPTIONS_KEY );
	$auto_id = ++$value[ '__auto_id' ];
	$new_set = [
		'id'     => $auto_id,
		'label'  => '',
		'breaks' => [ [ 'width >= 300px', 2 ] ]
	];
	$value[ 'sets' ][] = $new_set;

	$did_save = save_option( $value );
	if ( $did_save ) {
		return rest_ensure_response( $new_set );
	} else {
		return rest_ensure_response(
			new WP_Error(
				'save_failure',
				'Mysteriously the settings failed to save. Maybe try again when you’ve gained skill.'
			)
		);
	}
}

/**
 * POST, PUT, PATCH callback for a single breakpoint set.
 */
function modify_set( WP_REST_Request $request ) {
	$id = $request->get_param( 'id' );
	// What if the id param is not set? It seems like this callback shouldn’t have to handle that
	// but I don’t know if the routes’ `args` property has to explicitly declare that it’s required
	// and its type?
	// if ( ! isset( $id ) )

	$sets = load_sets();
	$set = null;
	$set_index = -1;
	foreach ( $sets as $index => $item ) {
		if ( $item[ 'id' ] !== $id ) continue;

		$set = $item;
		$set_index = $index;
		break;
	}
	if ( ! $set ) return not_found_set( $id );

	$next_properties = $request->get_json_params();
	$modified_set = wp_parse_args( $next_properties, $set );
	$sets[ $set_index ] = $modified_set;

	$did_save = save_sets( $sets );
	if ( $did_save ) {
		return rest_ensure_response( $sets );
	} else {
		return rest_ensure_response(
			new WP_Error(
				'save_failure',
				'Mysteriously the settings failed to save. Maybe try again when you’ve gained skill.',
				$next_properties
			)
		);
	}
}

/**
 * DELETE callback for a single breakpoint set.
 */
function delete_set( WP_REST_Request $request ) {
	$sets = load_sets();
	$id = $request->get_param( 'id' );
	if ( ! isset( $id ) ) return rest_ensure_response( $sets );

	$id = (integer) $id;
	$set_index = -1;
	foreach ( $sets as $index => $item ) {
		if ( $item[ 'id' ] !== $id ) continue;

		$set_index = $index;
		break;
	}
	if ( $set_index === -1 ) return not_found_set( $id );

	array_splice( $sets, $set_index, 1 );

	$did_save = save_sets( $sets );
	if ( $did_save ) {
		return rest_ensure_response( $sets );
	} else {
		return rest_ensure_response(
			new WP_Error(
				'save_failure',
				'Mysteriously the settings failed to save. Maybe try again when you’ve gained skill.',
				$id
			)
		);
	}
}

/**
 * GET callback for breakpoint sets or a single breakpoint set by id.
 */
function get_sets( WP_REST_Request $request ) {
	$sets = load_sets();
	$id = $request->get_param( 'id' );
	// Can handling the case of an unset id be obviated with `args` property declaring it
	// as required in the registration of the route?
	if ( ! isset( $id ) ) return rest_ensure_response( $sets );

	// The id param is a string, which is curious because it’s an integer in
	// modify_set. Is it different because of the different method?
	$id = (integer) $id;
	$set = null;
	foreach ( $sets as $item ) {
		if ( $item[ 'id' ] !== $id ) continue;

		$set = $item;
		break;
	}
	if ( $set ) return rest_ensure_response( $set );

	return not_found_set( $id );
}
