/* *********************************************
 * created: 2024-05-01 01:05
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

import { Text, View, Image, TouchableOpacity, StyleSheet, Dimensions, Platform } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

const cZoom = Platform.OS === 'ios' ? 0 : 0.2;
const { width, height } = Dimensions.get('window');
const isTablet = (Math.max(width, height)/Math.min(width, height) <= 1.5);
const qrSize = Math.round(width * (isTablet? 0.5 : 0.7));
const maskColWidth = (width - qrSize) / 2;
const maskRowHeight = Math.round((height - qrSize) / 2);
const maskRowTop = Platform.OS === 'ios' ? 130 : 80;
const maskRowBottom = Math.round(maskRowHeight + (maskRowHeight - maskRowTop));
const imgQRFrame = require('../images/qr_frame.gif');
const imgQRDisabled = require('../images/qr_disabled.gif');
const imgClose = require('../images/close.png');

export default function CameraScanner(props) {
	const [permission, requestPermission] = useCameraPermissions();
	
	if (!permission) {
    return <View />;
  }
	if (!permission.granted) {
    return (
      <View style={[styles.container, { justifyContent: 'center', backgroundColor: '#DEEBF7' }]}>
        <Text style={styles.tips}>{props.lang.cameraPermission}</Text>
				<TouchableOpacity onPress={requestPermission}>
					<Text style={[styles.tips, { color: 'green', paddingVertical: 10, marginTop: 20, marginBottom: 10 }]}>{props.lang.grantPermission}</Text>
				</TouchableOpacity>
				<TouchableOpacity onPress={props.onClose}>
					<Text style={[styles.tips, { paddingVertical: 10 }]}>{props.lang.back}</Text>
				</TouchableOpacity>
      </View>
    );
  }

	return (
		<View style={[styles.container, props.styles??{}]}>
			<CameraView zoom={cZoom}
					onBarcodeScanned={props.stateData.scanned ? undefined : props.onBarcodeScanned}
					barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
					style={[StyleSheet.absoluteFillObject, styles.cameraView]}
				>
				<View style={styles.maskOutter}>
					<View style={[styles.maskTop, styles.maskRow, styles.maskFrame]}>
						<Text style={styles.maskHide}></Text>
						<Text onPress={props.onClose} style={styles.maskHide}>
							<Image source={imgClose} />
						</Text>
					</View>
					<View style={[styles.maskCenter, styles.maskRow]}>
						<View style={[{ width: maskColWidth }, styles.maskFrame]} />
						<View style={styles.maskInner}>
							<Image style={styles.qr_frame} source={props.stateData.scanned ? imgQRDisabled : imgQRFrame} />
						</View>
						<View style={[{ width: maskColWidth }, styles.maskFrame]} />
					</View>
					<View style={[styles.maskBottom, styles.maskRow, styles.maskFrame]}>
						<View style={styles.blankHeight} />
						{props.stateData.status == 0 && props.msgDefault && (
							<Text style={[styles.tips, styles.description]}>{props.msgDefault}</Text>
						)}
						{props.stateData.status == 1 && props.stateData.msg && (
							<Text style={[styles.tips, styles.qrc_success]}>{props.stateData.msg}</Text>
						)}
						{(props.stateData.status == 2 || props.stateData.status == 3) && props.stateData.msg && (
							<Text style={[styles.tips, styles.qrc_error]}>{props.stateData.msg}</Text>
						)}
						{(props.stateData.status == 4 || props.stateData.status == 9) && (
							<Text style={[styles.tips, styles.qrc_process]}>{props.stateData.msg??props.lang.processing}</Text>
						)}
					</View>
				</View>
			</CameraView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		color: '#000',
	},
	qr_frame: {
		width: '100%',
		height: '100%',
	},
	cancel: {
		fontSize: width * (isTablet? 0.06: 0.07),
		fontWeight: 'bold',
		textAlign: 'center',
		marginTop: 20,
		width: '100%',
		color: 'red',
	},
	tips: {
		fontSize: width * (isTablet? 0.04: 0.05),
		fontWeight: 400,
		textAlign: 'center',
		width: '100%',
		minHeight: 50,
		paddingHorizontal: '5%',
	},
	description: {
		color: '#000',
	},
	qrc_success: {
		color: '#000',
	},
	qrc_error: {
		color: '#000',
	},
	qrc_process: {
		color: 'blue',
	},
	blankHeight: {
		height: 30,
	},

	cameraView: {
		flex: 1,
		justifyContent: 'flex-start',
	},
	maskOutter: {
		position: 'absolute',
		top: 0,
		left: 0,
		width: '100%',
		alignItems: 'center',
		justifyContent: 'space-around',
	},
	maskInner: {
		width: qrSize,
		height: qrSize,
	},
	maskFrame: {
		backgroundColor: '#FFF',
	},
	maskRow: {
		width: '100%',
	},
	maskTop: {
		flex: 1,
		flexDirection: 'row',
		alignItems: 'flex-end',
		justifyContent: 'space-between',
		height: maskRowTop,
	},
	maskBottom: {
		height: maskRowBottom,
	},
	maskCenter: {
		flex: 1,
		flexDirection: 'row',
	},
	maskHide: {
		color: '#8DC63F',
		fontSize: 25,
		fontWeight: 'normal',
		textAlign: 'center',
		paddingVertical: 5,
		paddingHorizontal: 10,
		marginBottom: 20,
		marginHorizontal: 20,
	},
});