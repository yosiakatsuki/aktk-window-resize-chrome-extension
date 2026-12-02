const listEl = document.getElementById( 'preset-list' );
const emptyEl = document.getElementById( 'preset-empty' );
const addForm = document.getElementById( 'add-form' );
const widthInput = document.getElementById( 'add-width' );
const heightInput = document.getElementById( 'add-height' );
const statusEl = document.getElementById( 'status' );

let presets = [];
let statusTimer = null;

function showStatus( text, isError = false ) {
	statusEl.textContent = text;
	statusEl.classList.toggle( 'status--error', isError );
	clearTimeout( statusTimer );
	statusTimer = setTimeout( () => {
		statusEl.textContent = '';
	}, 3000 );
}

// 変更のたびに保存し、一覧を描き直す
async function saveAndRender( message ) {
	await chrome.storage.local.set( { presets } );
	render();
	showStatus( message );
}

function createButton( label, ariaLabel, onClick, disabled = false ) {
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'button';
	button.textContent = label;
	button.setAttribute( 'aria-label', ariaLabel );
	button.disabled = disabled;
	button.addEventListener( 'click', onClick );
	return button;
}

function move( index, offset ) {
	const target = index + offset;
	[ presets[ index ], presets[ target ] ] = [ presets[ target ], presets[ index ] ];
	saveAndRender( '並び順を保存しました。' );
}

function remove( index ) {
	const [ removed ] = presets.splice( index, 1 );
	saveAndRender( `${ removed.width } × ${ removed.height } を削除しました。` );
}

function render() {
	listEl.replaceChildren();
	emptyEl.hidden = presets.length > 0;

	presets.forEach( ( preset, index ) => {
		const label = `${ preset.width } × ${ preset.height }`;
		const item = document.createElement( 'li' );
		item.className = 'preset-item';

		const size = document.createElement( 'span' );
		size.className = 'preset-item__size';
		size.textContent = label;

		const deleteButton = createButton( '削除', `${ label } を削除`, () => remove( index ) );
		deleteButton.classList.add( 'button--danger' );

		item.append(
			size,
			createButton( '↑', `${ label } を上へ移動`, () => move( index, -1 ), index === 0 ),
			createButton( '↓', `${ label } を下へ移動`, () => move( index, 1 ), index === presets.length - 1 ),
			deleteButton
		);
		listEl.append( item );
	} );
}

addForm.addEventListener( 'submit', ( event ) => {
	event.preventDefault();
	const size = parseSize( widthInput.value, heightInput.value );

	// 不正な値をプリセットに入れると、ポップアップでのリサイズが失敗するため追加しない
	if ( ! size ) {
		showStatus( `幅・高さは ${ SIZE_MIN }〜${ SIZE_MAX } の整数で入力してください。`, true );
		return;
	}

	// 同じサイズのボタンが並ぶと紛らわしいため、重複は追加しない
	if ( presets.some( ( p ) => p.width === size.width && p.height === size.height ) ) {
		showStatus( `${ size.width } × ${ size.height } はすでに登録されています。`, true );
		return;
	}

	presets.push( size );
	addForm.reset();
	saveAndRender( `${ size.width } × ${ size.height } を追加しました。` );
} );

document.getElementById( 'reset' ).addEventListener( 'click', () => {
	// 誤操作で独自のプリセットが消えないよう、確認でキャンセルされたら何もしない
	if ( ! confirm( 'プリセットを初期値に戻しますか？' ) ) {
		return;
	}
	presets = DEFAULT_PRESETS.map( ( preset ) => ( { ...preset } ) );
	saveAndRender( '初期値に戻しました。' );
} );

async function init() {
	const stored = await chrome.storage.local.get( { presets: DEFAULT_PRESETS } );
	presets = stored.presets;
	render();
}

init();
