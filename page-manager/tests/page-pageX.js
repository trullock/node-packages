import './pageX.htm'
import Page from './page.js';
import {registerPage, PageNotFoundError} from '@trullock/page-manager';
import { loadMarkup } from './helpers.js';

export default registerPage({
	name: 'pageX', 
	route: '/page/{x}',
	loadMarkup,
	pageClass: class extends Page {

		title = "Page X";

		constructor($page) {
			super($page);
		}

		show(opts)
		{
			// shows the 404 page in place of this one, keeping the URL
			if (opts.x != 'A' && opts.x != 'B')
				throw new PageNotFoundError(`There's no page ${opts.x}`);

			this.$page.querySelector('#PageX').textContent = "Page: " + opts.x;
			return super.show(opts);
		}
	}
});