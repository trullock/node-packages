import './page404.htm'
import Page from './page.js';
import {registerPage} from '@trullock/page-manager';
import { loadMarkup } from './helpers.js';

export default registerPage({
	name: 'page404', 
	route: '/404',
	loadMarkup,
	pageClass: class extends Page {

		title = "Page 404";

		// shown in place of the page which wasn't found, with its error
		show(opts) {
			this.$page.querySelector('.js-error').textContent = opts.error?.message ?? '';
			return super.show(opts);
		}
	}
});