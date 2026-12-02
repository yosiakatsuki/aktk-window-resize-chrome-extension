// リサイズ後、ページの再レイアウトを待つ時間（ミリ秒）
const LAYOUT_WAIT_MS = 200;
// 最大化・全画面を解除したあと、ウィンドウの切り替えを待つ時間（ミリ秒）
const STATE_WAIT_MS = 600;

const currentSizeEl = document.getElementById( 'current-size' );
const messageEl = document.getElementById( 'message' );
const presetsEl = document.getElementById( 'presets' );
const presetsEmptyEl = document.getElementById( 'presets-empty' );
const customForm = document.getElementById( 'custom-form' );
const widthInput = document.getElementById( 'custom-width' );
const heightInput = document.getElementById( 'custom-height' );

const sleep = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );

function showMessage( text, type = 'error' ) {
	messageEl.textContent = text;
	messageEl.classList.toggle( 'message--info', type === 'info' );
	messageEl.hidden = false;
}

function hideMessage() {
	messageEl.hidden = true;
}

// 操作中の二重実行を防ぐため、ボタンをまとめて無効化する
function setBusy( busy ) {
	document.querySelectorAll( 'button' ).forEach( ( button ) => {
		button.disabled = busy;
	} );
}

// アクティブタブの表示領域サイズを取得する。取得できないページでは例外になる
async function measureViewport() {
	const [ tab ] = await chrome.tabs.query( { active: true, currentWindow: true } );
	const [ result ] = await chrome.scripting.executeScript( {
		target: { tabId: tab.id },
		func: () => ( { width: window.innerWidth, height: window.innerHeight } ),
	} );
	return result.result;
}

async function updateCurrentSize() {
	const viewport = await measureViewport();
	currentSizeEl.textContent = `${ viewport.width } × ${ viewport.height }`;
	return viewport;
}

async function resizeViewport( width, height ) {
	let win = await chrome.windows.getCurrent();

	// 最大化・全画面・最小化のままではサイズを変えられないため、先に通常状態へ戻す
	if ( win.state !== 'normal' ) {
		await chrome.windows.update( win.id, { state: 'normal' } );
		await sleep( STATE_WAIT_MS );
		win = await chrome.windows.getCurrent();
	}

	// ウィンドウ全体と表示領域の差分（タブバー・アドレスバーなど）を足して合わせる
	const before = await measureViewport();
	await chrome.windows.update( win.id, {
		width: width + ( win.width - before.width ),
		height: height + ( win.height - before.height ),
	} );
	await sleep( LAYOUT_WAIT_MS );

	let after = await measureViewport();

	// ブックマークバーの表示切り替えなどで差分が変わった場合に備え、1回だけ補正する
	if ( after.width !== width || after.height !== height ) {
		win = await chrome.windows.getCurrent();
		await chrome.windows.update( win.id, {
			width: win.width + ( width - after.width ),
			height: win.height + ( height - after.height ),
		} );
		await sleep( LAYOUT_WAIT_MS );
		after = await measureViewport();
	}

	return after;
}

async function handleResize( width, height ) {
	hideMessage();
	setBusy( true );
	try {
		const result = await resizeViewport( width, height );
		currentSizeEl.textContent = `${ result.width } × ${ result.height }`;

		// ディスプレイより大きい・ウィンドウの最小幅より小さいなどで、指定どおりにならなかったことを伝える
		if ( result.width !== width || result.height !== height ) {
			showMessage(
				`${ width } × ${ height } にできませんでした（実際: ${ result.width } × ${ result.height }）。ディスプレイのサイズやウィンドウの最小幅を確認してください。`
			);
		}
	} catch ( error ) {
		showMessage( `サイズを変更できませんでした: ${ error.message }` );
	} finally {
		setBusy( false );
	}
}

function renderPresets( presets ) {
	presetsEl.replaceChildren();
	presetsEmptyEl.hidden = presets.length > 0;

	presets.forEach( ( preset ) => {
		const button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'button';
		button.textContent = `${ preset.width } × ${ preset.height }`;
		button.addEventListener( 'click', () => handleResize( preset.width, preset.height ) );
		presetsEl.append( button );
	} );
}

// 入力欄の値は、次回ポップアップを開いたときに復元できるよう入力のたびに保存する
function saveLastInput() {
	chrome.storage.local.set( {
		lastInput: { width: widthInput.value, height: heightInput.value },
	} );
}

customForm.addEventListener( 'submit', ( event ) => {
	event.preventDefault();
	const size = parseSize( widthInput.value, heightInput.value );

	// 不正な値のまま windows.update() を呼ぶとエラーになるため、ここで止める
	if ( ! size ) {
		showMessage( `幅・高さは ${ SIZE_MIN }〜${ SIZE_MAX } の整数で入力してください。` );
		return;
	}
	handleResize( size.width, size.height );
} );

widthInput.addEventListener( 'input', saveLastInput );
heightInput.addEventListener( 'input', saveLastInput );

document.getElementById( 'open-options' ).addEventListener( 'click', ( event ) => {
	event.preventDefault();
	chrome.runtime.openOptionsPage();
} );

async function init() {
	const { presets, lastInput } = await chrome.storage.local.get( {
		presets: DEFAULT_PRESETS,
		lastInput: { width: '', height: '' },
	} );
	renderPresets( presets );
	widthInput.value = lastInput.width;
	heightInput.value = lastInput.height;

	try {
		await updateCurrentSize();
	} catch {
		// chrome:// やウェブストアなど、拡張機能からスクリプトを実行できないページでは操作できない
		showMessage(
			'このページでは表示領域のサイズを取得できません（chrome:// のページやChromeウェブストアなど）。通常のWebページで使ってください。'
		);
		setBusy( true );
	}
}

init();
