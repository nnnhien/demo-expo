/* *********************************************
 * created: 2025-09-02 19:10
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

import { Component } from 'react';
import { Text, View, Image, Alert, StyleSheet, Linking, Modal, Dimensions, Platform, BackHandler } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import { Camera } from 'expo-camera';
import { WebView } from 'react-native-webview';
import * as Contacts from 'expo-contacts';
import * as Device from 'expo-device';
import * as KeepAwake from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';

import SpinnerScreen from './SpinnerScreen';
import incomSoft_config from '../constants/config';
import Languages from '../constants/language';
import CameraScanner from '../components/CameraScanner';
import { TnTelephony, StoreData, sendRecursiveMessage } from '../libraries/LocalData';
import * as dbManager from '../libraries/Database';

SplashScreen.preventAutoHideAsync();

const { width, height } = Dimensions.get('window');
const isTablet = (Math.max(width, height)/Math.min(width, height) <= 1.5);

Notifications.setNotificationHandler({
	handleNotification: async () => ({
		shouldShowAlert: true,
		shouldPlaySound: true,
		shouldSetBadge: true,
	}),
});

export default class WebPageScreen extends Component {
	_unsubNetInfo = null;
	_subBackHandler = null;
	_subNotification = null;
	webview = null;
	web_url = null;

	_qrcState = null;
	_data = {lang:"vn", user:null, pushtoken:null, notification:null, qrcMsg:null};

	canGoBack = false;
	objWatchLocation = null;
	
	// @static: methods call for web
	_webMethods = {
		success: "LULO.MobileApp.success",
		failure: "LULO.MobileApp.failure",
		location: "LULO.AppLocation.parse",
		notification: "LULO.handleNotification",
		message: "LULO.showMSG"
	};
	/** @type {SQLite.SQLiteDatabase} */
	_db = null;
	/** @type {sendRecursiveMessage} */
	_sendMsgCtrl = null;
	
	constructor(props) {
		super(props);
		// qrcStatus: Default: 0; Success: 1; False: 2; Added: 3; Processing: 4; DisplayMessage: 9
		this._qrcState = { isCameraScannerVisible: false, scanned: false, qrcStatus: 0, qrcMsg: null };
		this.state = {
			isLoading: true,
			isConnected: -1,
			isWebError: false,
			isWebLoading: null,
			locationPermission: null,
			isWatchLocation: false,
			msg: null,
			isMsgInitiated: false,
			// notification
			newMessage: false,
			canPushToken: false,
			isFirstNotification: true,
			// defaul
			...this._qrcState
		};
		this.web_url = incomSoft_config.WebPageURL;
	};
	componentDidMount() {
		this._unsubNetInfo = NetInfo.addEventListener(this._handleConnectivityChange);
		this._subNotification = Notifications.addNotificationResponseReceivedListener(this.handleNotificationResponse);
		this._subBackHandler = BackHandler.addEventListener('hardwareBackPress', this.onBackPress);
		// Init DB
		dbManager.initDatabase().then(db => {
			this._db = db;
		}).catch(error => console.error('Init DB failed:', error));
		//
		this.initLoadingData();
	};
	componentWillUnmount() {
		this._unsubNetInfo && this._unsubNetInfo();
		this._subNotification && this._subNotification.remove();
		this._subBackHandler && this._subBackHandler.remove();
		try {
			// close database
			if( this._db && this._db.closeAsync ) {
				this._db.closeAsync();
				console.log('Database closed successfully');
			}
			// clear timeouts and KeepAwake
			if( this._sendMsgCtrl ) {
				this._sendMsgCtrl.deactivateAll();
			}
			// Ensure KeepAwake is deactivated
			KeepAwake.deactivateKeepAwake().catch(error => console.error('Deactivate KeepAwake failed:', error));
		} catch (error) {
			console.error('Error Unmount():', error);
		}
	};
	_handleConnectivityChange = (state) => {
		this.setState({isConnected: state.isInternetReachable});
	};
	onBackPress = () => {
		if( this.state.isCameraScannerVisible ) {
			// this is un-use
			// use for Modal.onRequestClose
			this.setState( this._qrcState );
			return true;
		}
		else {
			if( this.canGoBack ) {
				let redirectTo = 'locationLink(-1);true;';
				this.webview.injectJavaScript(redirectTo);
				this.canGoBack = false;
				return true;
			}
		}
		BackHandler.exitApp();
	};
	checkInternet = () => {
		NetInfo.fetch().then(state => {
			this.setState({isConnected: state.isInternetReachable});
		});
	};
  initLoadingData = async () => {
		this.setState({ isLoading: false });
		await SplashScreen.hideAsync();
	};
	_s = () => {
		const lang = this._data.lang.length > 2? this._data.lang.substring(this._data.lang.length-2) : this._data.lang;
		return Languages[lang]?? Languages["vn"];
	};
	
	handleNotificationResponse = (response) => {
		let data = response?.notification?.request?.content?.data;
		if( data && typeof(data) === 'object' ) {
			// valid load state of webview
			if (this.state.isWebLoading === false) {
				// webview loaded [false] -> js call
				this.callWebInjectJS( data, this._webMethods.notification );
			}
			else {
				// webview not-load [true | null] -> call at onWebLoadEnd()
				this._data.notification = data;
				this.setState({newMessage: true});
			}
		}
	};
	registerForPushNotificationsAsync = async () => {
		this._data.pushtoken = null;
		if (Device.isDevice) {
			if (Platform.OS === 'android') {
				await Notifications.setNotificationChannelAsync('default', {
					name: 'default',
					importance: Notifications.AndroidImportance.MAX,
					vibrationPattern: [0, 250, 250, 250],
					lightColor: '#FF231F7C',
				});
			}
			const { status: existingStatus, ios: iosStatus } = await Notifications.getPermissionsAsync();
			let finalStatus = existingStatus;
			if (existingStatus !== 'granted') {
				const { status } = await Notifications.requestPermissionsAsync({
						ios: {
							allowAlert: true,
							allowBadge: true,
							allowSound: true
						},
					});
				finalStatus = status;
			}
			if (finalStatus !== 'granted') {
				this.setState({canPushToken: false, msg: 'Failed to get push token for push notification!'});
				return false;
			}
			try {
				const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
				if (!projectId) {
					this.setState({canPushToken: false, msg: 'Project ID not found'});
					throw new Error('Project ID not found');
				}
				if (Platform.OS === 'ios' && (!iosStatus || iosStatus?.allowsBadge !== true)) {
					const { status } = await Notifications.requestPermissionsAsync({
							ios: {
								allowAlert: true,
								allowBadge: true,
								allowSound: true
							},
						});
				}
				const token = (
					await Notifications.getExpoPushTokenAsync({projectId})
				).data;
				if( token ) {
					this._data.pushtoken = { expo: token, os: Platform.OS };
					this.setState({canPushToken: true});
					return true;
				}
			} catch (err) {
				this.setState({canPushToken: false, msg: JSON.stringify(err)});
			}
		} else {
			this.setState({canPushToken: false, msg: 'Must use physical device for Push Notifications'});
		}
		return false;
	};

	// Permissions
	requestPermission = async (type, callback) => {
		const _s = this._s();
		let perms, ret = { type: type.toLowerCase(), success: false, error: "" };
		type = type && typeof(type) === 'string'? type.toLowerCase() : 'undefined';
		switch( type ) {
			case 'notification':
				ret.success = await this.registerForPushNotificationsAsync();
				if( !ret.success ) ret.error = _s.notificationPermission;
				break;
			case 'camera':
				try {
					perms = await Camera.requestCameraPermissionsAsync();
					ret.success = perms && perms.granted;
					if( !ret.success ) ret.error = _s.cameraPermission;
				} catch (err) {
					console.log(err);
				}
				break;
			case 'microphone':
				try {
					perms = await Camera.requestMicrophonePermissionsAsync();
					ret.success = perms && perms.granted;
					if( !ret.success ) ret.error = _s.microphonePermission;
				} catch (err) {
					console.log(err);
				}
				break;
			case 'contacts':
				try {
					perms = await Contacts.requestPermissionsAsync();
					ret.success = perms && perms.granted;
					if( !ret.success ) ret.error = _s.contactPermission;
				} catch (err) {
					console.log(err);
				}
				break;
			case 'sim':
				ret = await TnTelephony.checkSimPerm();
				break;
			case 'sms':
				ret = await TnTelephony.checkSmsPerm();
				break;
			
			case 'location':
				Alert.alert(_s.error, "Coming soon!");
				break;
			default:
				Alert.alert(_s.error, `${_s.invalid} ${type}`);
				break;
		}
		ret.type = type.toLowerCase();
		this.callWebInjectJS( ret, callback );
	};
	
	setBadgeCount = async (badgeCount) => {
		await Notifications.setBadgeCountAsync(badgeCount);
	};
	// QR Code
	startScanQRC = (msg) => {
		this._data.qrcMsg = msg??null;
		this.setState({isCameraScannerVisible: true});
	};
	handleBarCodeScanned = ({ type, data }) => {
		if( this.callWebInjectJS(data) ) {
			this.setState({scanned: true, qrcMsg: null});
		}
	};
	hideBarCodeScan = () => {
		this.setState( this._qrcState );
	};
	onWebConfirm = (ret, callback) => {
		this.callWebInjectJS( ret, callback );
	};
	openLinkURL = async (url) => {
		try {
			const supported = await Linking.canOpenURL(url);
			if( supported ) {
				if( this._isDownload(url) ) {
					await this.handleFileDownload(url);
				} else {
					await Linking.openURL(url);
				}
			} else {
				Alert.alert(this._s().no_link, url);
			}
		} catch (e) {
			Alert.alert(this._s().no_link, url);
		}
	};
	openDirectURL = async (url) => {
		try {
			await Linking.openURL(url);
		} catch (e) {
			Alert.alert(this._s().no_link, url);
		}
	};
	previewLinkURL = async (url) => {
		await this.openBrowserURL(url);
	};
	
	getLocalData = async (args, arr) => {
		let retval = null, key = null;
		if( typeof(args.data) === 'string' ) {
			key = args.data;
		}
		if( key && typeof(arr) !== 'undefined' && typeof(arr[key]) !== 'undefined' ) {
			retval = arr[key];
		} else {
			retval = await TnTelephony.loadLibData(args.data);
		}
		retval.action = args.action;
		this.callWebInjectJS( retval, args.callback );
	};
	onActionDB = async (args) => {
		let retval = await dbManager.processDynamicAction(args.data);
		retval.action = args.action;
		this.callWebInjectJS( retval, args.callback );
	};
	onStoreData = async (args) => {
		let retval = await StoreData.process(args.data);
		retval.action = args.action;
		this.callWebInjectJS( retval, args.callback );
	};
	onRunning = async (args) => {
		let msg = null;
		if( this._sendMsgCtrl ) {
			let retval = await this._sendMsgCtrl.buildData(args.data);
			if( args.callback ) {
				retval.action = args.action;
				this.callWebInjectJS( retval, args.callback );
			} else if( !retval.success ) {
				msg = retval.error;
			}
		} else {
			msg = "The message handler has not been initialized. Please try again!";
		}
		if( msg ) {
			this.callWebInjectJS({ message: msg, options: "error" }, this._webMethods.message);
		}
	};
	sendSMS = async (args) => {
		let retval = { success: false, error: "", data: null, action: args.action, dataByKey: 'result' };
		if( typeof(args) !== 'object' || typeof(args.data) !== 'object' ) {
			retval.error = "Invalid arguments of sendSMS()!";
		}
		else if( typeof(args.data.phone) === 'undefined' || typeof(args.data.message) === 'undefined' ) {
			retval.error = "Invalid args.data of sendSMS()!";
		}
		else {
			const result = await TnTelephony.sendSMS(args.data);
			Object.assign(retval, result);
		}
		this.callWebInjectJS( retval, args.callback );
	};

	callWebInjectJS = (params, callback) => {
		if( !callback || typeof(callback) !== 'string' ) callback = this._webMethods.success;
		if( this.webview && typeof(callback) === 'string' ) {
			this.webview.injectJavaScript( `${callback}( ${JSON.stringify(params)} );true;` );
			return true;
		}
		return false;
	};
	//
	onWebMessage = (event) => {
		const _s = this._s();
		let title = 'skip', args = {};
		try {
			args = JSON.parse(event.nativeEvent.data);
		} catch (error) {
			args = { action: "Error", data: "Unknown data passed via postMessage()", callback: null };
			console.error('onWebMessage() error:', e);
		}
		switch( args.action || 'unknown' ) {
			case 'Alert':
			case 'Error':
			case 'Message':
				title = _s[args.action.toLowerCase()]??_s.alert;
				break;
			case 'confirm':
				Alert.alert(
					_s.confirm, args.data,
					[
						{ text: _s.cancel, onPress: () => this.onWebConfirm(false, args.callback), style: 'cancel' },
						{ text: _s.ok, onPress: () => this.onWebConfirm(true, args.callback) }
					],
					{ cancelable: false }
				);
				break;
			
			case 'openLink':
				this.openLinkURL(args.data);
				break;
			case 'openDirect':
				this.openDirectURL(args.data);
				break;
			case 'openBrowser':
			case 'previewLink':
				this.previewLinkURL(args.data);
				break;
			
			case 'scanQRC':
				this.startScanQRC(args.data);
				break;
			case 'setScanResult':
				try {
					let key, objState = {};
					if( typeof(args.data) === 'object' ) {
						for( key in this._qrcState )
							if( key != 'isCameraScannerVisible' && typeof(args.data[key]) !== 'undefined' )
								objState[key] = args.data[key];
						//
						this.setState(objState);
					}
				} catch (e) {
					Alert.alert(_s.error, `${_s.invalid} [ ${args.action} ]`);
				}
				break;
			case 'hideScanQRC':
			case 'resetScanQRC':
				this.setState(this._qrcState);
				break;
			
			case 'getLocation':
			case 'watchLocation':
			case 'stopWatchLocation':
				Alert.alert(_s.error, `Coming soon [ ${args.action} ]`);
				break;
			
			case 'setData':
				if( typeof(args.data) === 'object' ) {
					for( const key in args.data )
						if( key != 'pushtoken' && key != 'notification' )
							this._data[key] = args.data[key];
				}
				else {
					Alert.alert(_s.error, `${_s.invalid} [ ${args.action} ]`);
				}
				break;
			case 'setState':
				if( typeof(args.data) === 'object' ) {
					this.setState(args.data);
				}
				else {
					Alert.alert(_s.error, `${_s.invalid} [ ${args.action} ]`);
				}
				break;
			case 'setBadge':
				this.setBadgeCount(args.data);
				break;
			case 'getData':
				this.getLocalData(args, this._data);
				break;
			case 'getState':
				this.getLocalData(args, this.state);
				break;
			
			case 'sendSMS':
				this.sendSMS(args);
				break;
			case 'dbAction':
			case 'ActionDB':
				this.onActionDB(args);
				break;
			case 'StoreData':
				this.onStoreData(args);
				break;
			case 'running':
				this.onRunning(args);
				break;
			
			case 'requestPermission':
				this.requestPermission(args.data, args.callback);
				break;
			
			default:
				title = _s.error;
				args = { data: `Unknown action (${args.action || 'undefine'}) on onWebMessage()`, callback: null};
				break;
		}
		if( title != 'skip' && typeof(args.data) === 'string' ) {
			Alert.alert(title, args.data);
		}
	};
	// 
	openBrowserURL = async (url) => {
		try {
			const supported = await Linking.canOpenURL(url);
			if( supported ) {
				await WebBrowser.openBrowserAsync(url);
			} else {
				Alert.alert(this._s().no_link, url);
			}
		} catch (e) {
			Alert.alert(this._s().no_link, url);
		}
	};
	handleFileDownload = async (url) => {
		try {
			let newUrl;
			if( url.includes('entryPoint=download') ) {
				newUrl = url.replace("=download&", "=downloadOnly&download_only=1&");
			} else {
				newUrl = url;
			}
			await this.openBrowserURL(newUrl);
		} catch (e) {
			Alert.alert(this._s().no_link, url);
		}
	};
	_isDownload = (url) => {
		try {
			const oUrl = new URL(url), fn = (oUrl.pathname.length > 5)? oUrl.pathname.split('/').pop() : '';
			return ( oUrl.search.includes('entryPoint=download') || (fn.length > 5 && fn.includes('.') && !(fn.includes('.php') || fn.includes('.htm') || fn.includes('.asp') || fn.includes('.exe')) ) );
		} catch (e) {
		}
		return false;
	};
	_usAgent = () => {
		let str = `${incomSoft_config.type}/${incomSoft_config.version}`;
		if( Platform.OS === 'ios' ) str = 'Safari/000.0 '+ str;
		return str;
	};
	_redirect = (url) => {
		if( !this.webview ) return;
		if( typeof(url) === 'undefined' || !url ) url = this.web_url;
		let js = `locationLink("${url}");true;`;
		this.webview.injectJavaScript(js);
	};
	_savePushToken = async () => {
		if( this.state.canPushToken === true && this.webview ) {
			this.callWebInjectJS( this._data.pushtoken, 'LULO.updatePushToken' );
			return true;
		}
		return false;
  };
	// 
	onWebOpenWindow = (syntheticEvent) => {
		if( syntheticEvent.nativeEvent ) {
			const { targetUrl } = syntheticEvent.nativeEvent;
			if( targetUrl && targetUrl != '#' ) {
				if( targetUrl.startsWith(incomSoft_config.SITE_URL) ) {
			//		this._redirect(targetUrl);
					let js = `popupDialogBox( "${targetUrl}&showSmart=true", incomCRM.language.get("app_strings", "LBL_VIEW_BUTTON") );true;`;
					this.webview.injectJavaScript(js);
				} else {
					WebBrowser.openBrowserAsync(targetUrl);
				}
				return false;
			}
		}
		return true;
	};
	onWebShouldStartRequest = (request) => {
		// check url for download
		if( this._isDownload(request.url) ) {
			this.handleFileDownload(request.url);
			return false;
		}
		return request.url.startsWith(incomSoft_config.SITE_URL);
	};
	onWebLoadStart = (syntheticEvent) => {
		this.setState({isWebLoading: true, isWebError: false});
	};
	onWebLoadEnd = async (syntheticEvent) => {
		this.canGoBack = false;
		// check url
		if( syntheticEvent.nativeEvent ) {
			const { url, canGoBack } = syntheticEvent.nativeEvent;
			if( url && url.includes('module=Users') && url.includes('action=Login') ) {
				this._redirect();
				return;
			}
			if( !url || (url && (url.length < 15 || url.includes('module=Home') || !url.includes('module='))) ) this.canGoBack = false;
			else this.canGoBack = canGoBack;
		}
		let newStates = {isWebLoading: false};
		// initialize recursive message sending controller
		if( !this.state.isMsgInitiated ) {
			this._sendMsgCtrl = new sendRecursiveMessage( this.webview, dbManager );
			newStates.isMsgInitiated = true;
		}
		let args = {};
		// send expo push token
		if( this.state.isFirstNotification && this._data.user ) {
			this.registerForPushNotificationsAsync();
			if( this.state.canPushToken ) {
				args.pushtoken = this._data.pushtoken;
			}
			// only one request
			newStates.isFirstNotification = false;
		}
		// send notification message
		if( this.state.newMessage && this._data.notification ) {
			args.notification = this._data.notification;
			this._data.notification = null;
			newStates.newMessage = false;
		}
		const params = {OS: Platform.OS, version: Platform.Version, width: width, height: height, barHeight: Constants.statusBarHeight, pushtoken: this._data.pushtoken};
		// set data to website
		const js = `(function() { LULO.Platform = ${JSON.stringify(params)}; LULO.appCustomerReady( ${JSON.stringify(args)} ); })();true;`;
		this.webview.injectJavaScript( js );
		this.setState(newStates);
	};
	onWebLoadError = (syntheticEvent) => {
		this.setState({isWebError: true});
	};
	renderLoading = () => {
		return (<SpinnerScreen styles={styles.loading} />);
	};
	renderError = () => {
		const reconnect = () => {
			if( this.state.isConnected === false ) {
				this.checkInternet();
			}
			else {
				this.setState({isWebError: false});
			}
		}
		const _s = this._s();
		return (
			<View style={[styles.lgcont, styles.loading]}>
				<Image style={styles.logo} source={require('../images/logo.png')} />
				<Text style={styles.tips}>{this.state.isConnected === false? _s.no_internet : _s.no_server}{'\n'}{_s.retry_1} <Text style={styles.reconnect} onPress={reconnect}>{_s.retry_2}</Text>!</Text>
			</View>
		);
	};

	render() {
		if( this.state.isLoading || this.state.isConnected === -1 ) {
			return null;
		}
		else if( this.state.isWebError ) {
			return this.renderError();
		}
		return (
			<View style={styles.container}>
				{(this.state.isConnected === false) && this.renderError()}
				<View style={styles.webpage}>
					<WebView
							style={styles.webview}
							cacheEnabled={true}
							scrollEnabled={true}
							javaScriptEnabled={true}
							domStorageEnabled={true}
							allowsFullscreenVideo={true}
							allowsInlineMediaPlayback={true}
							mediaPlaybackRequiresUserAction={false}
	//						mediaPlaybackRequiresUserAction={((Platform.OS !== 'android') || (Platform.Version >= 17)) ? false : undefined}
	//						userAgent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_14_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/77.0.3865.90 Safari/537.36"
							automaticallyAdjustContentInsets={true}
							showsVerticalScrollIndicator={false}
							showsHorizontalScrollIndicator={false}
							allowsBackForwardNavigationGestures={true}
							applicationNameForUserAgent={this._usAgent()}
							ref={ref => (this.webview = ref)}
							source={{ uri: this.web_url }}
							onMessage={event => this.onWebMessage(event)}
							onOpenWindow={this.onWebOpenWindow}
							onLoadStart={this.onWebLoadStart}
							onLoadEnd={this.onWebLoadEnd}
							onHttpError={this.onWebLoadError}
							onError={this.onWebLoadError}
							onShouldStartLoadWithRequest={this.onWebShouldStartRequest}
						/>
					{this.state.isWebLoading && this.renderLoading()}
				</View>
				<Modal animationType="slide" transparent={true} visible={this.state.isCameraScannerVisible} onRequestClose={this.hideBarCodeScan}>
					<CameraScanner
							onBarcodeScanned={this.handleBarCodeScanned}
							onClose={this.hideBarCodeScan}
							lang={this._s()}
							msgDefault={this._data.qrcMsg}
							stateData={ {scanned: this.state.scanned, status: this.state.qrcStatus, msg: this.state.qrcMsg} }
						/>
				</Modal>
			</View>
		);
	}

}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		color: '#044F98',
		backgroundColor: '#DEEBF7',
	},
	lgcont: {
		flex: 1,
		width: '100%',
		height: '110%',
		color: '#000',
		backgroundColor: '#FFF',
		alignItems: 'center',
		justifyContent: 'center',
	},
	loading: {
		position: 'absolute',
		zIndex: 99,
	},
	logo: {
		marginBottom: '10%',
		width: width * 0.5,
		maxHeight: width * 0.5,
		resizeMode: 'stretch',
	},
	webpage: {
		flex: 1,
	},
	webview: {
		backgroundColor: 'transparent',
	},
	reconnect: {
		color: 'red',
		fontWeight: 'bold',
		textDecorationLine: 'underline',
	},
	tips: {
		fontSize: width * (isTablet? 0.04: 0.05),
		fontWeight: 'bold',
		textAlign: 'center',
		width: '100%',
		minHeight: 50,
		paddingHorizontal: '5%',
	},
	
});
