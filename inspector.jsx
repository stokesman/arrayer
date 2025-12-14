const {
	BlockControls,
	InspectorControls,
	__experimentalSpacingSizesControl: SpacingSizesControl,
} = window.wp.blockEditor;
const {
	BaseControl,
	Button,
	Disabled,
	DropdownMenu,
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
	__experimentalToolsPanelItem: ToolsPanelItem,
	__experimentalUnitControl: UnitControl,
} = window.wp.components;
const { useMergeRefs, useRefEffect } = window.wp.compose;
const { store: coreDataStore } = window.wp.coreData;
const { createElement: el, Fragment, useImperativeHandle, useRef, useState } = window.wp.element;

import { useSettings } from '@wordpress/block-editor';
import { __experimentalHStack as HStack, MenuGroup, PanelBody, RadioControl, ToolbarDropdownMenu } from '@wordpress/components';
import { dispatch, select, useDispatch, useSelect } from '@wordpress/data';
import { check, closeSmall, create, customLink, desktop, fullscreen, image, link, linkOff, moreVertical, moveTo, pencil, replace, trash } from '@wordpress/icons';
import { store } from 's8-arrayer-store';
import { cN } from './block.js';
import styles from './editor.module.css';
import { __, _x } from './i18n.js';

const gapLabel = 'Gap';
const gapSides = [ 'vertical', 'horizontal' ];

// biome-ignore format: my brain likes it this way.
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
			className: styles.placeOverlay,
			focusOnMount: false,
			placement: 'overlay',
			variant: 'unstyled',
			style: { '--gc': background },
			__unstableSlotName: 'block-toolbar',
		},
		el(
			'div',
			{ className: styles.placePill },
			el(
				Button,
				{
					accessibleWhenDisabled: true,
					disabled,
					variant: 'link',
					className: styles.placeReset,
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
				icon: desktop,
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
							onHover: () => {}, // Shushes TS.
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
			{ group: 'block' },
			el( ToolbarButton, {
				icon: methodIcons[ attributes.method ],
				label: `Method: ${ attributes.method }`,
				onClick: () => setAttributes( {
					method: attributes.method === 'biaxial'
						? 'columnar'
						: 'biaxial'
				} ),
			} ),
			el( Link, { attributes, setAttributes } ),
			el( ToolbarButton, {
				icon: replace,
				label: 'First to last',
				onClick: () => {
					const [ one, ...rest ] = attributes.images;
					setAttributes( { images: [ ...rest, one ] } );
				}
			} ),
			el( ToolbarButton, {
				icon: moveTo,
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

const LINK_DESTINATION_NONE = 'none';
const LINK_DESTINATION_MEDIA = 'media';
const LINK_DESTINATION_LIGHTBOX = 'lightbox';
const LINK_DESTINATION_ATTACHMENT = 'attachment';

const LINK_OPTIONS = [
	{
		icon: customLink,
		label: __( 'Link images to attachment pages' ),
		value: LINK_DESTINATION_ATTACHMENT,
	},
	{
		icon: image,
		label: __( 'Link images to media files' ),
		value: LINK_DESTINATION_MEDIA,
	},
	{
		icon: fullscreen,
		label: __( 'Enlarge on click' ),
		value: LINK_DESTINATION_LIGHTBOX,
		infoText: __( 'Scale images with a lightbox effect' ),
	},
	{
		icon: linkOff,
		label: _x( 'None', 'Media item link option' ),
		value: LINK_DESTINATION_NONE,
	},
];

const Link = ( { attributes, setAttributes }) => {
	// Use the core/image setting for lightbox which is funny because the block
	// doesn’t render image blocks. Dunno, if this is problematic though.
	const [ lightboxSetting ] = useSettings( 'blocks.core/image.lightbox' );
	console.log('Link', {lightboxSetting})

	const optionList = ! lightboxSetting?.allowEditing
		? LINK_OPTIONS.filter( o => o.value !== LINK_DESTINATION_LIGHTBOX )
		: LINK_OPTIONS;

	/** @type {Parameters<typeof ToolbarDropdownMenu>[0]['children']} */
	const menuRender = ( { onClose } ) => {
		const options = [];
		for (const option of optionList ) {
			const isOptionSelected =
				attributes.linkTo === option.value;
			options.push(
				<MenuItem
					key={ option.value }
					isSelected={ isOptionSelected }
					className={ cN(
						'components-dropdown-menu__menu-item',
						isOptionSelected && 'is-active'
					) }
					iconPosition="left"
					icon={ option.icon }
					onClick={ () => {
						const { value: linkTo } = option;
						setAttributes( { linkTo } );
						onClose();
					} }
					role="menuitemradio"
					info={ option.infoText }
				>
					{ option.label }
				</MenuItem>
			);
		}
		return <MenuGroup>{ options }</MenuGroup>
	};
	return (
		<ToolbarDropdownMenu
			icon={ link }
			label={ __( 'Link' ) }
		>
			{ menuRender }
		</ToolbarDropdownMenu>
	);
};

export const Inspector = ( {
	attributes,
	attributesDefinition,
	blockRef,
	clientId,
	setAttributes,
} ) => {
	const { usePadding } = attributes.gap;
	const { top: paddingTop, left: paddingLeft } = attributes.style?.spacing?.padding ?? {};
	const [ vertical, horizontal ] = usePadding
		? [ paddingTop, paddingLeft ]
		: attributes.gap.values;
	const resetGap = () => setAttributes( { gap: attributesDefinition.gap.default });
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
					className: styles.gapControl,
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
					} )
				),
			)
		),
		el(
			InspectorControls,
			{ group: 'advanced' },
			el( BreakpointSetsManager, { attributes, blockRef } )
		),
		el( InspectorControls, null, el(ResponsivePanel, { attributes, setAttributes }) ),
	);
}

const ResponsivePanel = ( { attributes, setAttributes }) => {
	// This records are the edited ones and they prolly should be.
	const [records, defaultId ] = useSelect( $ => {
		const { getEntityRecords } = $( coreDataStore );
		const { getDefaultBreakpointSetId } = $( store );
		return [ getEntityRecords( ...entityArgs ), getDefaultBreakpointSetId() ];
	}, [] );

	const effectRadioClassnameForDefault = useRefEffect( /** @param {HTMLElement} node */( node ) => {
		const defaultValue = select( store ).getDefaultBreakpointSetId();
		const input = node.querySelector(`input[value='${defaultValue}']`);
		if ( input ) {
			input.classList.add( styles.breakpointSetRadio__defaultOption );
			return () =>
				input.classList.remove( styles.breakpointSetRadio__defaultOption );
		}
	}, [ defaultId ] );
	// Generate the control options from the breakpoint sets. The bulk of this is just to
	// produce descriptions that show the set’s range of slots and queries.
	const options = records.map( ( { breaks, id, label } ) => {
		const [ firstBreak, ...restBreaks ] = breaks;
		let [minQuery, minSlot] = firstBreak;
		[ minQuery ] = minQuery.match(/\d+.+/);
		let minQueryQuantity = parseFloat( minQuery );
		let maxQuery = minQuery,
		    maxSlot = minSlot,
		    maxQueryQuantity = minQueryQuantity;
		for ( const [query, slot] of restBreaks ) {
			const [ queryMeasure ] = query.match(/\d+.+/);
			const queryQuantity = parseFloat( queryMeasure );
			if ( queryQuantity < minQueryQuantity ) {
				minQuery = queryMeasure;
				minQueryQuantity = queryQuantity;
			}
			if ( queryQuantity > maxQueryQuantity ) {
				maxQuery = queryMeasure;
				maxQueryQuantity = queryQuantity;
			}
			minSlot = Math.min( minSlot, slot );
			maxSlot = Math.max( maxSlot, slot );
		}
		return {
			description: breaks.length > 1
				? `${ minSlot }–${ maxSlot } adjacent / ${ minQuery }–${ maxQuery }`
				: `${ minSlot } adjacent / ${ minQuery }`,
			label,
			value: id
		}
	})
	return (
		<PanelBody title="Responsive">
			<div ref={ effectRadioClassnameForDefault }>
				<HStack className={ styles.breakpointSetRadioHeader }>
					<BaseControl.VisualLabel>Breakpoint set</BaseControl.VisualLabel>
					<Button
						onClick={ () => setAttributes({ breakpointSet: undefined }) }
						accessibleWhenDisabled
						disabled={ ! attributes.breakpointSet }
						size="small"
						label="Use the default"
						showTooltip
					>
						Unset
					</Button>
				</HStack>
				<RadioControl
					className={ styles.breakpointSetRadio }
					label="Breakpoint set"
					help="Control the horizontal adjacency of items in response to the container width."
					options={ options }
					onChange={( value ) => {
						setAttributes( { breakpointSet: parseInt( value ) })
					}}
					selected={ attributes.breakpointSet }
					hideLabelFromVision
				/>
			</div>
		</PanelBody>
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
	dispatch( store ).startEditingBreakpointSet( addedSet.id );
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

	const [ editingBreakpointSetId, defaultId ] = useSelect( $ => {
		const { getEditingBreakpointSetId, getDefaultBreakpointSetId } = $( store );
		return /** @type { const } */ (
			[ getEditingBreakpointSetId(), getDefaultBreakpointSetId() ]
		);
	}, [] );
	const isEditing = !! editingBreakpointSetId;
	const {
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
				{ className: styles.listItem$isEditing },
				el(
					BreakpointSetEdit,
					{ subject: set, effectIsMatch }
				)
			  )
			: el(
				Item,
				{
					className: styles.listItem,
					inert: isEditingSibling ? 'true' : null,
				},
				el( Text, {
					truncate: true,
					// Having to set text-wrap-mode here seems like definitely a bug in the wp-component’s truncate styles.
					style: { textWrapMode: 'nowrap' },
					children: set.label,
				} ),
				el( Icon, {
					icon: isDefault && check,
					size: 16,
					style: { fill: 'var(--wp-admin-theme-color)' },
				} ),
				el( DropdownMenu, {
					label: 'Actions',
					icon: moreVertical,
					className: styles.breakpointer__setActionsDropdown,
					toggleProps: { size: 'small' },
					popoverProps: { resize: false },
					children: ( { onClose } ) => el( Fragment, null,
						el( MenuItem, {
							icon: pencil,
							onClick: () => startEditingBreakpointSet( set.id )
						}, 'Edit' ),
						// Maybe…
						// el( MenuItem, { icon: addCard }, 'Duplicate' ),
						el( MenuItem, {
							icon: check,
							disabled: isDefault,
							onClick: () => {
								setDefaultBreakpointSet( set.id );
								onClose();
							}
						}, 'Set as default' ),
						el( MenuItem, {
							icon: trash,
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
			// className: styles.breakpointer',
			// as: 'fieldset',
			help,
			__nextHasNoMarginBottom: true,
		},
		el( HStack,
			{ className: styles.breakpointer__header },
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
					icon: create,
					label: 'Add new breakpoint set',
					disabled: !! editingBreakpointSetId,
					onClick: addBreakpointSet,
				} )
		),
		el(
			ItemGroup,
			{
				className: styles.breakpointer__setList,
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
	const { endEditingBreakpointSet } = useDispatch( store );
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
		{ className: styles.breakpointSetEdit },
		el( InputControl, {
			label: 'Breakpoint set label',
			placeholder: 'Label this set…',
			value: label,
			onChange: ( nextLabel ) =>
				editBreakpointSet( id, { label: nextLabel } ),
			className: styles.breakpointSetEdit__label,
			hideLabelFromVision: true,
			size: 'compact',
		} ),
		el(
			ItemGroup,
			{
				className: styles.breakpointSetEdit__list,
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
						className: styles.listItem,
					},
					el( UnitControl, {
						...sharedUnitAndNumberInputProps,
						hideLabelFromVision,
						className: styles.breakpointSetEdit__queryWidth,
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
									className: styles.breakpointSetEdit__queryComparator,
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
						className: styles.breakpointSetEdit__upto,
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
						className: styles.breakpointSetEdit__delete,
						label: 'Delete',
						icon: closeSmall,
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
				{ className: styles.listItem },
				el(
					Button,
					{
						label: 'Add breakpoint',
						icon: create,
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
