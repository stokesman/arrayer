import { Rect, SVG } from '@wordpress/components';

// Origin Lucide’s layout-dashboard
export default (
	<SVG
		width="24"
		height="24"
		viewBox="0 0 24 24"
		style={ { fill: 'none' } }
		stroke="currentColor"
		strokeWidth="1.5"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
	>
		<Rect width="7" height="9" x="3" y="3" rx="1"/>
		<Rect width="7" height="5" x="14" y="3" rx="1"/>
		<Rect width="7" height="9" x="14" y="12" rx="1"/>
		<Rect width="7" height="5" x="3" y="16" rx="1"/>
	</SVG>
);