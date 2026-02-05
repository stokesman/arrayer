import {
	BlockControls,
	InspectorControls,
	MediaReplaceFlow,
	__experimentalSpacingSizesControl as SpacingSizesControl,
	useSettings,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	Disabled,
	DropdownMenu,
	__experimentalHStack as HStack,
	Icon,
	__experimentalInputControl as InputControl,
	__experimentalItem as Item,
	__experimentalItemGroup as ItemGroup,
	MenuGroup,
	MenuItem,
	MenuItemsChoice,
	__experimentalNumberControl as NumberControl,
	PanelBody,
	RadioControl,
	Rect,
	__experimentalSpacer as Spacer,
	SVG,
	__experimentalText as Text,
	ToggleControl,
	ToolbarButton,
	ToolbarDropdownMenu,
	__experimentalToolsPanelItem as ToolsPanelItem,
	__experimentalUnitControl as UnitControl,
} from '@wordpress/components';
import { useMergeRefs, useRefEffect } from '@wordpress/compose';
import { store as coreDataStore } from '@wordpress/core-data';
import { dispatch, select, useDispatch, useSelect } from '@wordpress/data';
import { useRef } from '@wordpress/element';
import {
	check,
	closeSmall,
	create,
	desktop,
	link,
	moreVertical,
	moveTo,
	pencil,
	replace,
	trash,
} from '@wordpress/icons';
import { store } from 's8-arrayer-store';
import styles from './editor.module.css';
import { __ } from './i18n.js';
import { ALLOWED_MEDIA_TYPES, cN, LINK_OPTIONS, LINK_TO_LIGHTBOX } from './misc.js';

/** @import { MutableRefObject } from 'react' */
/** @import { BlockAttributes, BlockScriptModuleData } from '$types' */
/** @import { setPlacementState } from './placement-mode' */

const gapLabel = 'Gap';
const gapSides = ['vertical', 'horizontal'];

// biome-ignore format: my brain likes it this way.
const biaxial = [
	[ 0, 0, 6, 8 ], [ 7, 0, 11, 6 ],
	[ 0, 9, 6, 6 ], [ 7, 7,  6, 9 ], [ 14,  7, 6, 4 ],
	                                 [ 14, 12, 6, 4 ]
]

const methodIcons = {
	biaxial: (
		<SVG viewBox="0 0 24 24">
			{...biaxial.map(([x, y, width, height]) => (
				<Rect x={2 + x} y={4 + y} width={width} height={height} />
			))}
		</SVG>
	),
	columnar: (
		<SVG viewBox="0 0 24 24">
			<Rect x={2} y={4} width={6} height={8} />
			<Rect x={9} y={4} width={6} height={4} />
			<Rect x={16} y={4} width={6} height={10} />
			<Rect x={2} y={13} width={6} height={6} />
			<Rect x={9} y={9} width={6} height={8} />
			<Rect x={16} y={15} width={6} height={4} />
		</SVG>
	),
};

/**
 * @param {Object} $
 * @param {BlockAttributes} $.attributes
 * @param {setPlacementState} $.dispatchPlacement
 * @param {boolean} $.isPlacementMode
 * @param {(v: ({url: string} & Record<string, *>[])) => void} $.onMediaReplace
 * @param {(v: Partial<BlockAttributes>) => void} $.setAttributes
 */
export const Controls = ({
	attributes,
	dispatchPlacement,
	isPlacementMode,
	onMediaReplace,
	setAttributes,
}) => {
	const { images } = attributes;
	const hasImages = images && images.length > 0;
	if (!hasImages) return;
	const mediaIds = images.reduce(
		(carry, image) => {
			if (image.id != null) carry.push(image.id);
			return carry;
		},
		/** @type {number[]} */ ([]),
	);
	let placementControls;
	if (isPlacementMode) {
		const hasPlacements = images.some(
			({ style }) => style && ('gridRowEnd' in style || 'gridColumnEnd' in style),
		);
		placementControls = (
			<>
				<ToolbarButton
					disabled={!hasPlacements}
					onClick={() =>
						setAttributes({
							images: images.map((image) => {
								const { gridRowEnd: _1, gridColumnEnd: _2, ...style } = image.style ?? {};
								return { ...image, style };
							}),
						})
					}
				>
					Reset All
				</ToolbarButton>
				<ToolbarDropdownMenu label="Breakpoints" icon={desktop}>
					{() => (
						<>
							<MenuItemsChoice
								choices={[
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
								]}
								value="wide"
								onHover={() => {}}
								onSelect={(v) => console.log('select', v)}
							/>
							<MenuItem onClick={() => {}}>Configure breakpoints</MenuItem>
						</>
					)}
				</ToolbarDropdownMenu>
			</>
		);
	}
	return (
		<>
			<BlockControls group="block">
				<LayoutMethodMenu
					value={attributes.method}
					onChange={(value) => setAttributes({ method: value })}
				/>
				<Link attributes={attributes} setAttributes={setAttributes} />
				<ToolbarButton
					icon={replace}
					label="First to last"
					onClick={() => {
						const [one, ...rest] = images;
						setAttributes({
							images: [...rest, one],
						});
					}}
				/>
				<ToolbarButton
					icon={moveTo}
					label="Enable manual placement"
					isPressed={isPlacementMode}
					onClick={() => {
						dispatchPlacement({
							isActive: !isPlacementMode,
						});
					}}
				/>
				{placementControls}
			</BlockControls>
			<BlockControls group="other">
				<MediaReplaceFlow
					allowedTypes={ALLOWED_MEDIA_TYPES}
					handleUpload={false}
					onSelect={onMediaReplace}
					name={__('Add')}
					multiple
					mediaIds={mediaIds}
					addToGallery
					variant="toolbar"
				/>
			</BlockControls>
		</>
	);
};

/**
 * @param {Object} $
 * @param {BlockAttributes['method']} $.value
 * @param {(v: BlockAttributes['method']) => void} $.onChange
 */
const LayoutMethodMenu = ({ value, onChange }) => {
	/** @type {{label: string, value: BlockAttributes['method'], info: string}[]} */
	const optionList = [
		{
			label: 'Biaxial',
			value: 'biaxial',
			info: 'Interleave in both axes',
		},
		{
			label: 'Columnar',
			value: 'columnar',
			info: 'Interleave in vertical axis',
		},
	];
	const renderMenu = () => {
		const options = optionList.map((option) => {
			const isSelected = option.value === value;
			return (
				<MenuItem
					icon={methodIcons[option.value]}
					value={option.value}
					info={option.info}
					isSelected={isSelected}
					onClick={() => onChange(option.value)}
					className={cN('components-dropdown-menu__menu-item', isSelected && 'is-active')}
					iconPosition="left"
					role="menuitemradio"
				>
					{option.label}
				</MenuItem>
			);
		});
		return <MenuGroup>{...options}</MenuGroup>;
	};

	return (
		<ToolbarDropdownMenu label="Layout" icon={methodIcons[value]}>
			{renderMenu}
		</ToolbarDropdownMenu>
	);
};

/**
 * @param {Object} $
 * @param {BlockAttributes} $.attributes
 * @param {(v: Partial<BlockAttributes>) => void} $.setAttributes
 */
const Link = ({ attributes, setAttributes }) => {
	// Use the core/image setting for lightbox which is funny because the block
	// doesn’t render image blocks. Dunno if this is problematic though.
	const [lightboxSetting] = useSettings('blocks.core/image.lightbox');
	const optionList = !lightboxSetting?.allowEditing
		? LINK_OPTIONS.filter((o) => o.value !== LINK_TO_LIGHTBOX)
		: LINK_OPTIONS;

	/** @type {Parameters<typeof ToolbarDropdownMenu>[0]['children']} */
	const menuRender = ({ onClose }) => {
		const options = [];
		for (const option of optionList) {
			const isOptionSelected = attributes.linkTo === option.value;
			options.push(
				<MenuItem
					isSelected={isOptionSelected}
					className={cN(
						// Seems wrong that these class names need added but they’re for
						// the selected state styling and it’s like this in the component
						// this was based on (the Gallery block’s edit).
						'components-dropdown-menu__menu-item',
						isOptionSelected && 'is-active',
					)}
					iconPosition="left"
					icon={option.icon}
					onClick={() => {
						const { value: linkTo } = option;
						setAttributes({
							linkTo,
						});
						onClose();
					}}
					role="menuitemradio"
					info={option.infoText}
				>
					{option.label}
				</MenuItem>,
			);
		}
		return <MenuGroup>{...options}</MenuGroup>;
	};
	return (
		<ToolbarDropdownMenu icon={link} label={__('Link')}>
			{menuRender}
		</ToolbarDropdownMenu>
	);
};

/**
 * @param {Object} $
 * @param {BlockAttributes} $.attributes
 * @param {BlockScriptModuleData['partialBlockType']['attributes']} $.attributesDefinition
 * @param {MutableRefObject<HTMLElement?>} $.blockRef
 * @param {string} $.clientId
 * @param {(v: Partial<BlockAttributes>) => void} $.setAttributes
 */
export const Inspector = ({
	attributes,
	attributesDefinition,
	blockRef,
	clientId,
	setAttributes,
}) => {
	const { usePadding } = attributes.gap;
	const { top: paddingTop, left: paddingLeft } = attributes.style?.spacing?.padding ?? {};
	const [vertical, horizontal] = usePadding
		? [paddingTop, paddingLeft]
		: attributes.gap.values;
	const resetGap = () =>
		setAttributes({
			gap: attributesDefinition.gap.default,
		});
	return (
		<>
			<InspectorControls group="dimensions">
				<ToolsPanelItem
					className={styles.gapControl}
					label={gapLabel}
					panelId={clientId}
					isShownByDefault
					hasValue={() => (!usePadding && !!vertical) || !!horizontal}
					onDeselect={resetGap}
					resetAllFilter={resetGap}
				>
					<ToggleControl
						label="Use padding for gap"
						checked={usePadding}
						onChange={(nextChecked) =>
							setAttributes({
								gap: {
									...attributes.gap,
									usePadding: nextChecked,
								},
							})
						}
						__nextHasNoMarginBottom
					/>
					<Spacer marginTop={4} />
					<Disabled isDisabled={usePadding}>
						<SpacingSizesControl
							label={gapLabel}
							sides={gapSides}
							values={{
								top: vertical,
								bottom: vertical,
								left: horizontal,
								right: horizontal,
							}}
							onChange={({ top, left }) => {
								setAttributes({
									gap: {
										usePadding,
										values: [top, left],
									},
								});
							}}
						/>
					</Disabled>
				</ToolsPanelItem>
			</InspectorControls>
			<InspectorControls group="advanced">
				<BreakpointSetsManager attributes={attributes} blockRef={blockRef} />
			</InspectorControls>
			<InspectorControls>
				<ResponsivePanel attributes={attributes} setAttributes={setAttributes} />
			</InspectorControls>
		</>
	);
};

/**
 * @param {Object} $
 * @param {BlockAttributes} $.attributes
 * @param {(v: Partial<BlockAttributes>) => void} $.setAttributes
 */
const ResponsivePanel = ({ attributes, setAttributes }) => {
	// This records are the edited ones and they prolly should be.
	const [records, defaultId] = useSelect(($) => {
		const { getEntityRecords } = $(coreDataStore);
		const { getDefaultBreakpointSetId } = $(store);
		return [getEntityRecords(...entityArgs), getDefaultBreakpointSetId()];
	}, []);
	const effectRadioClassnameForDefault = useRefEffect(
		/** @param {HTMLElement} node */ (node) => {
			const defaultValue = select(store).getDefaultBreakpointSetId();
			const input = node.querySelector(`input[value='${defaultValue}']`);
			if (input) {
				input.classList.add(styles.breakpointSetRadio__defaultOption);
				return () => input.classList.remove(styles.breakpointSetRadio__defaultOption);
			}
		},
		[defaultId],
	);
	// Generate the control options from the breakpoint sets. The bulk of this is just to
	// produce descriptions that show the set’s range of slots and queries.
	const options = records.map(({ breaks, id, label }) => {
		const [firstBreak, ...restBreaks] = breaks;
		let [minQuery, minSlot] = firstBreak;
		[minQuery] = minQuery.match(/\d+.+/);
		let minQueryQuantity = parseFloat(minQuery);
		let maxQuery = minQuery,
			maxSlot = minSlot,
			maxQueryQuantity = minQueryQuantity;
		for (const [query, slot] of restBreaks) {
			const [queryMeasure] = query.match(/\d+.+/);
			const queryQuantity = parseFloat(queryMeasure);
			if (queryQuantity < minQueryQuantity) {
				minQuery = queryMeasure;
				minQueryQuantity = queryQuantity;
			}
			if (queryQuantity > maxQueryQuantity) {
				maxQuery = queryMeasure;
				maxQueryQuantity = queryQuantity;
			}
			minSlot = Math.min(minSlot, slot);
			maxSlot = Math.max(maxSlot, slot);
		}
		return {
			description:
				breaks.length > 1
					? `${minSlot}–${maxSlot} adjacent / ${minQuery}–${maxQuery}`
					: `${minSlot} adjacent / ${minQuery}`,
			label,
			value: id,
		};
	});
	return (
		<PanelBody title="Responsive">
			<div ref={effectRadioClassnameForDefault}>
				<HStack className={styles.breakpointSetRadioHeader}>
					<BaseControl.VisualLabel>Breakpoint set</BaseControl.VisualLabel>
					<Button
						onClick={() =>
							setAttributes({
								breakpointSet: undefined,
							})
						}
						accessibleWhenDisabled
						disabled={!attributes.breakpointSet}
						size="small"
						label="Use the default"
						showTooltip
					>
						Unset
					</Button>
				</HStack>
				<RadioControl
					className={styles.breakpointSetRadio}
					label="Breakpoint set"
					help="Control the horizontal adjacency of items in response to the container width."
					options={options}
					onChange={(value) => {
						setAttributes({
							breakpointSet: parseInt(value),
						});
					}}
					selected={attributes.breakpointSet}
					hideLabelFromVision
				/>
			</div>
		</PanelBody>
	);
};

const entityArgs = ['arrayer-breakpoint-set', 'breakpointSet'];

const editBreakpointSet = (id, edits) => {
	dispatch(coreDataStore).editEntityRecord(...entityArgs, id, edits, {
		undoIgnore: true,
	});
};

const addBreakpointSet = async () => {
	const addedSet = await dispatch(coreDataStore).saveEntityRecord(...entityArgs, {});
	dispatch(store).startEditingBreakpointSet(addedSet.id);
};

const deleteBreakpointSet = (id) => {
	dispatch(coreDataStore).deleteEntityRecord(...entityArgs, id);
};

const setBreakpoint = (subject, index, { comparator, width, count }) => {
	const nextValues = [...subject.breaks];
	nextValues[index] = [`width ${comparator} ${width}`, count];
	editBreakpointSet(subject.id, {
		breaks: nextValues,
	});
};

const deleteBreakpoint = (subject, index) => {
	const nextValues = [...subject.breaks];
	nextValues.splice(index, 1);
	editBreakpointSet(subject.id, {
		breaks: nextValues,
	});
};

/**
 * @param {Object} $
 * @param {BlockAttributes} $.attributes
 * @param {MutableRefObject<HTMLElement?>} $.blockRef
 */
const BreakpointSetsManager = ({ attributes: { breakpointSet }, blockRef }) => {
	// Highlights the element if its query is matching the block’s container query.
	// This doesn’t work actively and doing so would require using this polyfill:
	// https://github.com/teetotum/match-container
	const effectIsMatch = useRefEffect(
		/** @param {HTMLElement} node */ ({ dataset: { query }, style }) => {
			const block = blockRef.current;
			if (block && block.ownerDocument.defaultView && block.firstElementChild) {
				const { getComputedStyle } = block.ownerDocument.defaultView;
				const linerStyle = getComputedStyle(block.firstElementChild);
				const computedQuery = linerStyle.getPropertyValue('--query');
				if (`'${query}'` === computedQuery) {
					style.setProperty(
						'background',
						'color-mix(in srgb, var( --wp-admin-theme-color ), #0000 95%)',
					);
				}
			}
		},
		[],
	);

	const records = useSelect(($) => {
		const { getEntityRecords, hasEditsForEntityRecord, getEditedEntityRecord } =
			$(coreDataStore);
		const saved = getEntityRecords(...entityArgs);
		if (!saved) return;
		const withEdits = [];
		for (const record of saved) {
			const hasEdits = hasEditsForEntityRecord(...entityArgs, record.id);
			withEdits.push(hasEdits ? getEditedEntityRecord(...entityArgs, record.id) : record);
		}
		return withEdits;
	}, []);

	let help;
	if (breakpointSet === undefined) {
		help = 'This block is using the default.';
	} else {
		const { label } = records.find(({ id }) => id === breakpointSet);
		help = `This block is using “${label}”.`;
	}

	const [editingBreakpointSetId, defaultId] = useSelect(($) => {
		const { getEditingBreakpointSetId, getDefaultBreakpointSetId } = $(store);
		return /** @type { const } */ [
			getEditingBreakpointSetId(),
			getDefaultBreakpointSetId(),
		];
	}, []);
	const isEditing = !!editingBreakpointSetId;
	const { setDefaultBreakpointSet, startEditingBreakpointSet } = useDispatch(store);

	if (!records) return;

	const items = records.map((set) => {
		const isDefault = defaultId === set.id;
		const [isEditingSibling, isEditingSelf] = isEditing
			? [set.id !== editingBreakpointSetId, set.id === editingBreakpointSetId]
			: Array(2).fill(false);
		return isEditingSelf ? (
			<Item className={styles.listItem$isEditing}>
				<BreakpointSetEdit subject={set} effectIsMatch={effectIsMatch} />
			</Item>
		) : (
			<Item className={styles.listItem} inert={isEditingSibling ? 'true' : null}>
				<Text truncate style={{ textWrapMode: 'nowrap' }}>
					{set.label}
				</Text>
				{isDefault && (
					<Icon icon={check} size={16} style={{ fill: 'var(--wp-admin-theme-color)' }} />
				)}
				<DropdownMenu
					label="Actions"
					icon={moreVertical}
					className={styles.breakpointer__setActionsDropdown}
					toggleProps={{ size: 'small' }}
					popoverProps={{ resize: false }}
				>
					{({ onClose }) => (
						<>
							<MenuItem icon={pencil} onClick={() => startEditingBreakpointSet(set.id)}>
								Edit
							</MenuItem>
							<MenuItem
								icon={check}
								disabled={isDefault}
								onClick={() => {
									setDefaultBreakpointSet(set.id);
									onClose();
								}}
							>
								Set as default
							</MenuItem>
							<MenuItem
								icon={trash}
								isDestructive
								onClick={() => {
									deleteBreakpointSet(set.id);
								}}
							>
								Delete
							</MenuItem>
						</>
					)}
				</DropdownMenu>
			</Item>
		);
	});
	return (
		<BaseControl
			// className={styles.breakpointer},
			// as="fieldset"
			help={help}
			__nextHasNoMarginBottom
		>
			<HStack className={styles.breakpointer__header}>
				<BaseControl.VisualLabel>Breakpoint sets</BaseControl.VisualLabel>
				<Button
					size="small"
					icon={create}
					label="Add new breakpoint set"
					disabled={!!editingBreakpointSetId}
					onClick={addBreakpointSet}
				/>
			</HStack>
			<ItemGroup
				className={styles.breakpointer__setList}
				isBordered
				isSeparated
				size="medium"
			>
				{...items}
			</ItemGroup>
		</BaseControl>
	);
};

// Hacky way to apply the emotion class name of UnitControl’s unit select to the
// comparator select element to avoid manually styling it to match.
/** @param {HTMLInputElement?} unitControlInputElement */
const effectBreakerComparatorClassAsUnitSelect = (unitControlInputElement) => {
	if (!unitControlInputElement) return;
	const [comparatorSelect, unitSelect] =
		unitControlInputElement.getElementsByTagName('select');
	const [className] = unitSelect.className.match(/[^\s]+UnitSelect[^\s]+/) || [];
	if (className) comparatorSelect.classList.add(className);
};

// Ref effect to ban the behavior of some browsers that change number inputs
// values from mouse wheeling. It comes at the cost of obstructing wheel
// scrolling over the input (if it’s focused).
/** @param {HTMLInputElement?} node */
const effectBanWheel = (node) => {
	if (!node) return;
	node.addEventListener('focus', toggleWheel);
	node.addEventListener('blur', toggleWheel);
};
/** @type {Parameters<HTMLInputElement['addEventListener']>} */
const banWheelArgs = ['wheel', (e) => e.preventDefault(), { passive: false }];
/** @param {FocusEvent} event */
const toggleWheel = ({ type, currentTarget }) => {
	if (!currentTarget) return;
	if (type === 'focus') currentTarget.addEventListener(...banWheelArgs);
	else currentTarget.removeEventListener(...banWheelArgs);
};

const BreakpointSetEdit = ({ subject, effectIsMatch }) => {
	const { endEditingBreakpointSet } = useDispatch(store);
	const revertBreakpointSetRef = useRef(subject);
	const { id, label, breaks } = subject;
	const sharedUnitAndNumberInputProps = {
		__nextHasNoMarginBottom: true,
		__next40pxDefaultSize: true,
		ref: effectBanWheel,
	};
	const effectItem = useMergeRefs([
		effectIsMatch,
		effectBreakerComparatorClassAsUnitSelect,
	]);
	return (
		<div className={styles.breakpointSetEdit}>
			<InputControl
				label="Breakpoint set label"
				placeholder="Label this set…"
				value={label}
				onChange={(nextLabel) => editBreakpointSet(id, { label: nextLabel })}
				className={styles.breakpointSetEdit__label}
				hideLabelFromVision
				size="compact"
			/>
			<ItemGroup className={styles.breakpointSetEdit__list} isSeparated size="small">
				{...breaks.map(([query, count], index, { length }) => {
					const [, comparator, width] = query.split(' ');
					const hideLabelFromVision = index !== 0;
					return (
						<Item ref={effectItem} data-query={query} className={styles.listItem}>
							<UnitControl
								{...sharedUnitAndNumberInputProps}
								hideLabelFromVision={hideLabelFromVision}
								className={styles.breakpointSetEdit__queryWidth}
								label="Width query"
								value={width}
								onChange={(nextWidth) =>
									setBreakpoint(subject, index, {
										comparator,
										width: nextWidth,
										count,
									})
								}
								prefix={
									<select
										className={styles.breakpointSetEdit__queryComparator}
										onChange={({ target: { value: nextComparator } }) =>
											setBreakpoint(subject, index, {
												comparator: nextComparator,
												width,
												count,
											})
										}
										value={comparator}
									>
										<option value=">=">{'>='}</option>
										<option value=">">{'>'}</option>
									</select>
								}
							/>
							<NumberControl
								{...sharedUnitAndNumberInputProps}
								hideLabelFromVision={hideLabelFromVision}
								className={styles.breakpointSetEdit__upto}
								label="Slots"
								value={count}
								min={2}
								onChange={(nextCount = '2') => {
									nextCount = parseInt(nextCount, 10);
									setBreakpoint(subject, index, {
										comparator,
										width,
										count: nextCount,
									});
								}}
								spinControls="none"
							/>
							<Button
								className={styles.breakpointSetEdit__delete}
								label="Delete"
								icon={closeSmall}
								size="small"
								disabled={length < 2}
								accessibleWhenDisabled
								onClick={() => {
									deleteBreakpoint(subject, index);
								}}
							/>
						</Item>
					);
				})}
				<Item className={styles.listItem}>
					<Button
						label="Add breakpoint"
						icon={create}
						size="small"
						onClick={() => {
							setBreakpoint(subject, breaks.length, {});
						}}
					/>
				</Item>
			</ItemGroup>
			<HStack
				style={{
					position: 'sticky',
					bottom: 0,
					background: '#fff',
				}}
			>
				<Button
					size="compact"
					onClick={() => {
						editBreakpointSet(subject.id, revertBreakpointSetRef.current);
						endEditingBreakpointSet();
					}}
					label="Revert changes and return"
				>
					Cancel
				</Button>
				<Button
					size="compact"
					onClick={endEditingBreakpointSet}
					variant="secondary"
					label="Keep changes and return"
				>
					Done
				</Button>
			</HStack>
		</div>
	);
};
