const {
	BlockControls,
	InspectorControls,
	__experimentalSpacingSizesControl: SpacingSizesControl,
} = wp.blockEditor;
const { store: blocksStore } = wp.blocks;
const {
	BaseControl,
	Button,
	Disabled,
	DropdownMenu,
	__experimentalHStack: HStack,
	Icon,
	__experimentalInputControl: InputControl,
	__experimentalItem: Item,
	__experimentalItemGroup: ItemGroup,
	MenuItem,
	MenuItemsChoice,
	__experimentalNumberControl: NumberControl,
	Popover,
	Rect,
	__experimentalSpacer: Spacer,
	SVG,
	__experimentalText: Text,
	ToggleControl,
	ToolbarButton,
	ToolbarDropdownMenu,
	__experimentalToolsPanelItem: ToolsPanelItem,
	__experimentalUnitControl: UnitControl,
} = wp.components;
const { useMergeRefs, useRefEffect } = wp.compose;
const { store: coreDataStore } = wp.coreData;
const { dispatch, useDispatch, useSelect } = wp.data;
const { createElement: el, Fragment, useImperativeHandle, useRef, useState } = wp.element;

const { name: blockTypeName, store } = window['s8/']['demo-masonry'];

const gapLabel = 'Gap';
const gapSides = [ 'vertical', 'horizontal' ];

const biaxial = [
	[ 0, 0, 6, 8 ], [ 7, 0, 11, 6 ],
	[ 0, 9, 6, 6 ], [ 7, 7,  6, 9 ], [ 14,  7, 6, 4 ],
	                                 [ 14, 12, 6, 4 ]
]

const methodIcons = {
	biaxial: el(
		SVG,
		{ viewBox: '0 0 24 24' },
		...biaxial.map( ([x, y, width, height]) =>
			el( Rect, { x: 2 + x, y: 4 + y, width, height } )
		),
	),
	columnar: el(
		SVG,
		{ viewBox: '0 0 24 24' },
		el( Rect, { x:  2, y:  4, width: 6, height:  8 } ),
		el( Rect, { x:  9, y:  4, width: 6, height:  4 } ),
		el( Rect, { x: 16, y:  4, width: 6, height: 10 } ),
		el( Rect, { x:  2, y: 13, width: 6, height:  6 } ),
		el( Rect, { x:  9, y:  9, width: 6, height:  8 } ),
		el( Rect, { x: 16, y: 15, width: 6, height:  4 } ),
	),
};

export const PlacingPopover = ( { itemData, handle, setItemStyle } ) => {
	const [ anchor, setAnchor ] = useState();
	useImperativeHandle( handle, () => setAnchor, [] );
	if ( ! anchor || ! itemData ) return;

	const { style: { background } } = anchor;
	const { gridColumnEnd, gridRowEnd } = itemData.style ?? {};
	const [ disabled, text ] = ! [ gridRowEnd, gridColumnEnd ].some( Boolean )
		? [ true, 'auto' ]
		: [ false, `${
					gridRowEnd == null ? 'auto' : gridRowEnd
				} / ${
					gridColumnEnd == null ? 'auto' : gridColumnEnd
				}`
		  ]

	return el(
		Popover,
		{
			anchor,
			animate: false,
			className: 's8-arrayer/place-overlay',
			focusOnMount: false,
			placement: 'overlay',
			variant: 'unstyled',
			style: { '--gc': background },
			__unstableSlotName: 'block-toolbar',
		},
		el(
			'div',
			{ className: 's8-arrayer/place-pill' },
			el(
				Button,
				{
					accessibleWhenDisabled: true,
					disabled,
					variant: 'link',
					className: 's8-arrayer/place-reset',
					onClick: () => {
						setItemStyle( { gridRowEnd: null, gridColumnEnd: null } );
					},
					label: 'Reset',
					showTooltip: ! disabled,
				},
				text
			)
		)
	);
};

export const Controls = ( {
	attributes,
	setAttributes,
	isPlacementMode,
	dispatchPlacement,
} ) => {
	const { images } = attributes;
	let placementControls;
	if ( isPlacementMode ) {
		const hasPlacements = images.some( ( { style } ) =>
			style && ( 'gridRowEnd' in style || 'gridColumnEnd' in style ) );
		placementControls = el(
			Fragment,
			null,
			el(
				ToolbarButton,
				{
					disabled: ! hasPlacements,
					onClick: () => setAttributes( {
						images: images.map( ( image ) => {
							const { gridRowEnd: _1, gridColumnEnd: _2, ...style } = image.style;
							return { ...image, style };
						} )
					} )
				},
				'Reset All'
			),
			el( ToolbarDropdownMenu, {
				label: 'Breakpoints',
				icon: 'screenoptions',
				children: () => {
					return el( Fragment, null,
						el( MenuItemsChoice, {
							choices: [
								{
									label: 'Narrow',
									value: 'narrow',
									info: '>= 300px',
								},
								{
									label: 'Regular',
									value: 'regular',
									info: '>= 600px',
								},
								{
									label: 'Wide',
									value: 'wide',
									info: '>= 900px',
								},
								{
									label: 'Extra Wide',
									value: 'x-wide',
									info: '>= 1200px',
								},
							],
							value: 'wide',
							onSelect: v => console.log('select', v),
						} ),
						el( MenuItem, { onClick: () => {} }, 'Configure breakpoints' )
					)
				},
			} )
		)
	}
	return el( Fragment, null,
		el(
			BlockControls,
			{ group: 'inline' },
			el( ToolbarButton, {
				icon: methodIcons[ attributes.method ],
				label: `Method: ${ attributes.method }`,
				onClick: () => setAttributes( {
					method: attributes.method === 'biaxial'
						? 'columnar'
						: 'biaxial'
				} ),
			} ),
			el( ToolbarButton, {
				icon: 'controls-repeat',
				label: 'First to last',
				onClick: () => {
					const [ one, ...rest ] = attributes.images;
					setAttributes( { images: [ ...rest, one ] } );
				}
			} ),
			el( ToolbarButton, {
				icon: 'move',
				label: 'Enable manual placement',
				isPressed: isPlacementMode,
				onClick: () => {
					dispatchPlacement( { isPlacementMode: ! isPlacementMode } )
				}
			} ),
			placementControls
		)
	)
}

export const Inspector = ( {
	attributes,
	blockRef,
	clientId,
	setAttributes,
} ) => {
	const blockTypeAttributes = useSelect(
		$ => $( blocksStore ).getBlockType( blockTypeName ).attributes , []
	);
	const { usePadding } = attributes.gap;
	const { top: paddingTop, left: paddingLeft } = attributes.style?.spacing?.padding ?? {};
	const [ vertical, horizontal ] = usePadding
		? [ paddingTop, paddingLeft ]
		: attributes.gap.values;
	const resetGap = () => setAttributes( { gap: blockTypeAttributes.gap.default });
	return el(
		Fragment,
		null,
		el(
			InspectorControls,
			{ group: 'dimensions' },
			// Adding this tool panel is curious in theme’s that don’t support dimensions.
			// Perhaps one would want it to honor that but this is just a POC.
			el(
				ToolsPanelItem,
				{
					className: 's8-demo-wp-masonry-block/gap-control',
					label: gapLabel,
					panelId: clientId,
					isShownByDefault: true,
					hasValue: () => ! usePadding && !! vertical || !! horizontal,
					onDeselect: resetGap,
					resetAllFilter: resetGap,
				},
				el( ToggleControl, {
					label: 'Use padding for gap',
					checked: usePadding,
					onChange: ( nextChecked ) => setAttributes( {
						gap: { ...attributes.gap, usePadding: nextChecked }
					} ),
					__nextHasNoMarginBottom: true,
				}),
				el( Spacer, { marginTop: 4 } ),
				el( Disabled, { isDisabled: usePadding },
					el( SpacingSizesControl, {
						label: gapLabel,
						sides: gapSides,
						values: { top: vertical, bottom: vertical, left: horizontal, right: horizontal },
						onChange: ( { top, left }) => {
							setAttributes({
								gap: {
									usePadding,
									values: [ top, left ]
								}
							});
						}
					} ),
					usePadding && el( 'style', {
						children: '.s8-demo-wp-masonry-block\\/gap-control fieldset{ opacity: .5 }'
					} )
				),
			)
		),
		el(
			InspectorControls,
			{ group: 'advanced' },
			el( BreakpointSetsManager, { attributes, blockRef } ) )
	);
}

const entityArgs = [ 'arrayer-breakpoint-set', 'breakpointSet' ];

const editBreakpointSet = ( id, edits ) => {
	dispatch( coreDataStore )
		.editEntityRecord(
			...entityArgs,
			id,
			edits,
			{ undoIgnore: true }
		);
}

const addBreakpointSet = async () => {
	const addedSet = await dispatch( coreDataStore )
		.saveEntityRecord( ...entityArgs, {} );
	dispatch( store ).startEditingBreakpointSet( addedSet );
}

const deleteBreakpointSet = ( id ) => {
	dispatch( coreDataStore ).deleteEntityRecord( ...entityArgs, id );
}

const setBreakpoint = ( subject, index, { comparator, width, count } ) => {
	const nextValues = [ ...subject.breaks ];
	nextValues[ index ] = [ `width ${ comparator } ${ width }`, count ];
	editBreakpointSet( subject.id, { breaks: nextValues } );
}

const deleteBreakpoint = ( subject, index ) => {
	const nextValues = [ ...subject.breaks ];
	nextValues.splice( index, 1 );
	editBreakpointSet( subject.id, { breaks: nextValues } );
}

const BreakpointSetsManager = ( {
	attributes: { breakpointSet },
	blockRef,
} ) => {
	// Highlights the element if its query is matching the block’s container query.
	// This doesn’t work actively and doing so would require using this polyfill:
	// https://github.com/teetotum/match-container
	const effectIsMatch = useRefEffect( ( { dataset: { query }, style } ) => {
		const block = blockRef.current;
		if ( block ) {
			const { getComputedStyle } = block.ownerDocument.defaultView;
			const linerStyle = getComputedStyle( block.firstElementChild );
			const computedQuery = linerStyle.getPropertyValue( '--query' );
			if ( `'${query}'` === computedQuery ) {
				style.setProperty(
					'background',
					'color-mix(in srgb, var( --wp-admin-theme-color ), #0000 95%)'
				);
			}
		}
	}, [] );

	const records = useSelect(
		$ => {
			const {
				getEntityRecords,
				hasEditsForEntityRecord,
				getEditedEntityRecord
			} = $( coreDataStore );
			const saved = getEntityRecords( ...entityArgs );

			if ( ! saved ) return;

			const withEdits = [];
			for ( const record of saved ) {
				const hasEdits = hasEditsForEntityRecord( ...entityArgs, record.id );
				console.log('loop entities', {id: record.id, hasEdits })
				withEdits.push(
					hasEdits
						? getEditedEntityRecord( ...entityArgs, record.id )
						: record
				)
			}
			return withEdits;
		},
		[]
	);

	let help;
	if ( breakpointSet === undefined ) {
		help = 'This block is using the default.';
	} else {
		const { label } = records.find( ( { id } ) => id === breakpointSet );
		help = `This block is using “${ label }”.`;
	}

	const [ /*allBreakpointSets,*/ editingBreakpointSetId, defaultId ] = useSelect( $ => {
		const { getEditingBreakpointSetId, getDefaultBreakpointSetId } = $( store );
		return [ getEditingBreakpointSetId(), getDefaultBreakpointSetId() ]
	}, [] );
	const isEditing = !! editingBreakpointSetId;
	const {
		// addBreakpointSet,
		setDefaultBreakpointSet,
		startEditingBreakpointSet,
	} = useDispatch( store );

	if ( ! records ) return;

	const items = records.map( ( set ) => {
		const isDefault = defaultId === set.id;
		const [ isEditingSibling, isEditingSelf ] = isEditing
			? [ set.id !== editingBreakpointSetId, set.id === editingBreakpointSetId ]
			: Array( 2 ).fill( false );
		return isEditingSelf
			? el(
				Item,
				{ className: 's8-arrayer-list-item+is-editing' },
				el(
					BreakpointSetEdit,
					{ subject: set, effectIsMatch }
				)
			  )
			: el(
				Item,
				{
					className: 's8-arrayer-list-item',
					inert: isEditingSibling ? 'true' : null,
				},
				el( Text, {
					truncate: true,
					// Having to set text-wrap-mode here seems like definitely a bug in the wp-component’s truncate styles.
					style: { textWrapMode: 'nowrap' },
					children: set.label,
				} ),
				el( Icon, {
					icon: isDefault && 'saved',
					size: 16,
					style: { color: 'var(--wp-admin-theme-color)' },
				} ),
				el( DropdownMenu, {
					label: 'Actions',
					icon: 'ellipsis',
					className: 's8-arrayer/breakpointer/set-actions-dropdown',
					toggleProps: { size: 'small', style: { transform: 'rotate(90deg)', WebkitTextStroke: '1.75px #fff' } },
					popoverProps: { resize: false },
					children: ( { onClose } ) => el( Fragment, null,
						el( MenuItem, {
							icon: 'edit',
							onClick: () => startEditingBreakpointSet( set )
						}, 'Edit' ),
						// Maybe…
						// el( MenuItem, { icon: 'clipboard' }, 'Duplicate' ),
						el( MenuItem, {
							icon: 'saved',
							disabled: isDefault,
							onClick: () => {
								setDefaultBreakpointSet( set.id );
								onClose();
							}
						}, 'Set as default' ),
						el( MenuItem, {
							icon: 'minus',
							isDestructive: true,
							onClick: () => {
								deleteBreakpointSet( set.id )
							}
						}, 'Delete' ),
					),
				} )
			)
	} );
	return el(
		BaseControl,
		{
			// className: 's8-arrayer/breakpointer',
			// as: 'fieldset',
			help,
			__nextHasNoMarginBottom: true,
		},
		el( HStack,
			{ className: 's8-arrayer/breakpointer/header' },
			el(
				BaseControl.VisualLabel,
				null,
				/** @todo Maybe this could use a truncation wrapper or styling… */
				'Breakpoint sets'
			),
			el(
				Button,
				{
					size: 'small',
					icon: 'plus-alt2',
					label: 'Add new breakpoint set',
					disabled: !! editingBreakpointSetId,
					onClick: addBreakpointSet,
				} )
		),
		el(
			ItemGroup,
			{
				className: 's8-arrayer/breakpointer/set-list',
				isBordered: true,
				isSeparated: true,
				size: 'medium'
			},
			...items
		)
	)
}

// Hacky way to apply the emotion class name of UnitControl’s unit select to the
// comparator select element to avoid manually styling it to match.
const effectBreakerComparatorClassAsUnitSelect = ( unitControlInputElement ) => {
	if ( ! unitControlInputElement ) return;
	const [ comparatorSelect, unitSelect ] = unitControlInputElement.getElementsByTagName( 'select' );
	const [ className ] = /[^\s]+UnitSelect[^\s]+/.exec( unitSelect.className );
	comparatorSelect.classList.add( className );
};

// Ref effect to ban the behavior of some browsers that change number inputs
// values from mouse wheeling. It comes at the cost of obstructing wheel
// scrolling over the input (if it’s focused).
const effectBanWheel = ( node ) => {
	if ( ! node ) return;
	node.addEventListener( 'focus', toggleWheel );
	node.addEventListener( 'blur', toggleWheel );
}
const banWheelArgs = [ e => e.preventDefault(), { passive: false } ];
const toggleWheel = ( { type, currentTarget } ) => {
	currentTarget[
		`${ type === 'focus' ? 'add' : 'remove' }EventListener`
	]( 'wheel', ...banWheelArgs );
};

const BreakpointSetEdit = ( { subject, effectIsMatch } ) => {
	const {
		endEditingBreakpointSet,
		// labelBreakpointSet,
		// replaceBreakpointSet,
		// setBreakpoint,
	} = useDispatch( store );
	const revertBreakpointSetRef = useRef( subject );
	const { id, label, breaks } = subject;
	const sharedUnitAndNumberInputProps = {
		__nextHasNoMarginBottom: true,
		__next40pxDefaultSize: true,
		ref: effectBanWheel,
	}
	const effectItem = useMergeRefs( [ effectIsMatch, effectBreakerComparatorClassAsUnitSelect ] );
	return el(
		'div',
		{ className: 's8-arrayer/breakpoint-set-edit' },
		el( InputControl, {
			label: 'Breakpoint set label',
			placeholder: 'Label this set…',
			value: label,
			onChange: ( nextLabel ) =>
				editBreakpointSet( id, { label: nextLabel } ),
			className: 's8-arrayer/breakpoint-set-edit/label',
			hideLabelFromVision: true,
			size: 'compact',
		} ),
		el(
			ItemGroup,
			{
				className: 's8-arrayer/breakpoint-set-edit/list',
				isSeparated: true,
				size: 'small',
			},
			...breaks.map( ( [ query, count ], index, { length } ) => {
				const [ , comparator, width ] = query.split( ' ' );
				const hideLabelFromVision = index !== 0;
				return el(
					Item,
					{
						ref: effectItem,
						'data-query': query,
						className: 's8-arrayer-list-item',
					},
					el( UnitControl, {
						...sharedUnitAndNumberInputProps,
						hideLabelFromVision,
						className: 's8-arrayer/breakpoint-set-edit/query-width',
						label: 'Width query',
						value: width,
						onChange: ( nextWidth ) =>
							setBreakpoint(
								subject,
								index,
								{ comparator, width: nextWidth, count }
							),
						prefix:
							el(
								'select',
								{
									className: 's8-arrayer/breakpoint-set-edit/query-comparator',
									onChange: ( { target: { value: nextComparator } } ) =>
										setBreakpoint(
											subject,
											index,
											{ comparator: nextComparator, width, count }
										),
									value: comparator,
								},
								el('option', { value: '>=' }, '>='),
								el('option', { value: '>' }, '>'),
							)
					} ),
					el( NumberControl, {
						...sharedUnitAndNumberInputProps,
						hideLabelFromVision,
						className: 's8-arrayer/breakpoint-set-edit/upto',
						label: 'Slots',
						value: count,
						min: 2,
						onChange: ( nextCount = '2' ) => {
							nextCount = parseInt( nextCount, 10 );
							setBreakpoint(
								subject,
								index,
								{ comparator, width, count: nextCount }
							);
						},
						spinControls: 'none',
					} ),
					el( Button, {
						className: 's8-arrayer/breakpoint-set-edit/delete',
						label: 'Delete',
						icon: 'minus',
						size: 'small',
						disabled: length < 2,
						accessibleWhenDisabled: true,
						onClick: () => {
							deleteBreakpoint( subject, index );
						}
					} )
				)
			} ),
			el(
				Item,
				{ className: 's8-arrayer-list-item' },
				el(
					Button,
					{
						label: 'Add breakpoint',
						icon: 'plus-alt2',
						size: 'small',
						onClick: () => {
							setBreakpoint( subject, breaks.length, {} )
						}
					}
				)
			)
		),
		el(
			HStack,
			{ style: { position: 'sticky', bottom: 0, background: '#fff' } },
			el(
				Button,
				{
					size: 'compact',
					onClick: () => {
						editBreakpointSet( subject.id, revertBreakpointSetRef.current );
						endEditingBreakpointSet();
					},
					label: 'Revert changes and return',
				},
				'Cancel'
			),
			el(
				Button,
				{
					size: 'compact',
					onClick: endEditingBreakpointSet,
					variant: 'secondary',
					label: 'Keep changes and return'
				},
				'Done'
			)
		)
	);
};
