// プリセットの初期値（設定画面の「初期値に戻す」でもこの内容に戻る）
const DEFAULT_PRESETS = [
	{ width: 1440, height: 900 },
	{ width: 1280, height: 800 },
	{ width: 768, height: 1024 },
	{ width: 375, height: 812 },
];

// 入力できるサイズの範囲
const SIZE_MIN = 100;
const SIZE_MAX = 10000;

// 幅・高さの入力値を検証し、正しければ数値に変換して返す。不正な場合は null
function parseSize( widthText, heightText ) {
	const width = Number( widthText );
	const height = Number( heightText );
	const isValid = ( value ) =>
		Number.isInteger( value ) && value >= SIZE_MIN && value <= SIZE_MAX;

	// 空欄・小数・範囲外は windows.update() に渡せないため、呼び出し側でエラー表示させる
	if ( ! isValid( width ) || ! isValid( height ) ) {
		return null;
	}
	return { width, height };
}
