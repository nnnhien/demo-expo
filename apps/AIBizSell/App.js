import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import WebPageScreen from './src/screens/WebPageScreen';

export default function App() {
	return (
		<View style={styles.container}>
			<WebPageScreen />
			<StatusBar style="dark" />
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor:"#ffffff",
	},
});