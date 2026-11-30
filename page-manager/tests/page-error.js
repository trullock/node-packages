import './error.htm'
import Page from './page.js';
import {registerPage} from '@trullock/page-manager';
import { loadMarkup } from './helpers.js';

// The error page, shown in place of a page which fails, such as /show-fail. It's found by its name, 'error'
export default registerPage({
	name: 'error',
	route: '/error',
	loadMarkup,
	pageClass: class extends Page {

		title = "Error";

		show(opts) {
			this.$page.querySelector('.js-error').textContent = opts.error?.message ?? '';
			return super.show(opts);
		}
	}
});
