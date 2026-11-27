// A base class for pages, which apps can extend. Page Manager doesn't need it: any class with these methods will do.
//
// It shows and hides the page by setting style.display, so the markup should start hidden that way, such as with
// style="display: none". Override show and hide to do it differently, calling super if need be.
export default class Page {

	constructor($page){
		this.$page = $page;
		this.visible = false;
	}

	// the tab's title, set after each show and update. Left as it is if null
	_title = null;
	get title() {
		return this._title;
	}
	set title(value) {
		this._title = value;
	}

	// once, before the page is first shown
	boot(opts){
		return Promise.resolve();
	}

	// when going to another url for this page, which is already showing
	update(opts) {
		return Promise.resolve();
	}

	// each time the page is shown
	show(opts) {
		if(!this.visible)
		{
			this.$page.style.display = 'block';
			this.visible = true;
		}

		return Promise.resolve();
	}

	// each time the page is hidden
	hide(event) {
		if(this.visible)
		{
			this.$page.style.display = 'none';
			this.visible = false;
		}

		return Promise.resolve();
	}
}
