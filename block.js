import { dispatch } from '@wordpress/data';
import { createRoot, createElement as el } from '@wordpress/element';
import { store as noticesStore } from '@wordpress/notices';
import copyTextToClipboard from 'copy-text-to-clipboard';
import { initialize as readyStore } from 's8-arrayer-store';
import BreakpointStyler from './breakpoint-styler.js';
import initializeEdit from './edit.jsx';
import icon from './icon.jsx';
import { baseClassname } from './misc.js';

const { registerBlockType } = window.wp.blocks;

const { addFilter } = window.wp.hooks;

/** @import {BlockAttributes, BlockScriptModuleData} from "$types" */

const getArrayerScriptData = () => {
	try {
		const dataScript = document.getElementById( 'wp-script-module-data-s8-arrayer-block' );
		if ( ! dataScript ) throw new ReferenceError(
			undefined,
			{ cause: 'The script module data element was not found.' }
		);
		/** @type {BlockScriptModuleData} */
		const data = JSON.parse( dataScript.textContent );
		return data;
	} catch ( err ) {
		if ( ! ( err instanceof Error ) ) throw err;

		const userMessage = 'Arrayer block cannot be registered due to an error.';
		const detailedMessage = `${ userMessage }\n${
			[ err.name, err.message, err.cause ].filter( Boolean ).join('\n')
		}`;
		dispatch( noticesStore ).createErrorNotice(
			userMessage,
			{ actions: [
				{
					label: 'Copy error',
					/** @param {MouseEvent & {currentTarget: HTMLButtonElement}} event */
					onClick: ( { currentTarget } ) => {
						const didCopy = copyTextToClipboard( detailedMessage );
						if ( didCopy )
							currentTarget.textContent = 'Copied ✔️';
						else alert(
							`Copy unsuccesful.\nTo report the original error, copy what follows:\n\n${ detailedMessage }`
						)
					}
				}
			] }
		);
	}
}

const data = getArrayerScriptData();

if ( data ) {
	const {
		editorStyleId,
		partialBlockType: { name: blockName, ...partialBlockType },
		restPaths,
	} = data;

	// Moves the editor style to the body so less specificity hacks are required
	// for the styles to have precedence over wp-components CSS-in-JS styles.
	document.body.appendChild( /** @type {HTMLLinkElement} */(
		document.getElementById( editorStyleId ) )
	);

	const edit = initializeEdit( data );

	readyStore( restPaths, partialBlockType.title );

	addFilter(
		'blocks.getBlockDefaultClassName',
		's8-arrayer/set-block-custom-class-name',
		( className, $blockName ) =>
			blockName === $blockName ? baseClassname() : className,
	);

	/** @type {typeof registerBlockType<BlockAttributes>} */(registerBlockType)(
		blockName, {
		...partialBlockType,
		icon,
		edit,
	} );

	// Renders the BreakpointStyler to its own root.
	const rootElement = document.createElement('u');
	const root = createRoot( rootElement );
	root.render( el( BreakpointStyler, { blockName } ) );
}
