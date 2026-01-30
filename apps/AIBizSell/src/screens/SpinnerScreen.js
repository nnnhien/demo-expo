/* *********************************************
 * created: 2022-05-01 01:05
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

import { StyleSheet, View, Text, ActivityIndicator } from 'react-native';

export default function SpinnerScreen(props) {
	return (
		<View style={[styles.container, props.styles??{}]}>
			<ActivityIndicator size="large" color="#0095D9" />
			{props.loadingTitle && (
				<View style={ {paddingVertical:10} }>
					<Text>{props.loadingTitle}</Text>
				</View>
				)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		width: '100%',
		height: '100%',
		backgroundColor: 'transparent',
	},
});