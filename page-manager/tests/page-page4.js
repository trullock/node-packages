import './page4.htm'
import Page from './page.js';
import {registerPage, replace} from '@trullock/page-manager';
import { loadMarkup } from './helpers.js';

export default registerPage({
	name: 'page4', 
	route: '/page4',
	loadMarkup,
	pageClass: class extends Page {

		title = "Page 4";

		constructor($page) {
			super($page);
		}

		// redirects: replace(), then return straight away, without waiting for it
		show(opts)
		{
			replace('/page1');
		}
	}
});