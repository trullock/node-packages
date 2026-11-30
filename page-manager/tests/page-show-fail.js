import './page404.htm' // doesnt matter
import Page from './page.js';
import {registerPage} from '@trullock/page-manager';
import { loadMarkup } from './helpers.js';

export default registerPage({
	name: 'pageShowFail', 
	route: '/show-fail',
	loadMarkup,
	pageClass: class extends Page {
		title = "Page 4";

		constructor($page) {
			super($page);
		}

		show(opts)
		{
			throw new Error('Cant show pageShowFail')
		}
	}
});