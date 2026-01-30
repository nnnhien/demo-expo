import { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Button, Dimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';

import { TinaTelephony, SendSmsOptions, TinaResultType } from 'tina-telephony';

const MARGIN = 40;
const DEVICE_WIDTH = Dimensions.get("window").width;

export default function App() {
  const [phone, setPhone] = useState("0908781326");
  const [message, setMessage] = useState("Hello incomSoft");
  const [result, setResult] = useState<TinaResultType | null>(null);

  return (
    <View style={styles.container}>
      <View style={{ paddingVertical: 10, textAlign: "center" }}>
        <Text style={styles.title}>Tina Debug</Text>
        <Text>SIM: {TinaTelephony.isSimAvailable() ? "Available" : "NOT"}</Text>
        <Text>SMS: {TinaTelephony.isSmsAvailable() ? "Available" : "NOT"}</Text>
      </View>

      <View style={styles.box_sms}>
        <View style={styles.box_top}>
          {/* Input phone */}
          <View style={styles.inputView}>
            <Text>Phone:</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone number"
              defaultValue={phone}
              onChangeText={(text) => setPhone(text)}
            />
          </View>

          {/* Input message */}
          <View style={styles.inputView}>
            <Text>Message:</Text>
            <TextInput
              style={styles.input}
              placeholder="Message"
              defaultValue={message}
              onChangeText={(text) => setMessage(text)}
            />
          </View>

          {/* Buttons */}
          <View style={{ flex: 1, paddingVertical: 10 }}>
            <Button
              title="Send SMS"
              onPress={async () => {
                const r = await sendSMS(phone, message);
                setResult(r ?? null);
              }}
            />
            <Button
              title="Sim Info"
              onPress={async () => {
                const r = await showSIM();
                setResult(r ?? null);
              }}
            />
          </View>
        </View>

        <View style={styles.box_bot}>
          <Text>Log:</Text>
          <Text>{JSON.stringify(result)}</Text>
        </View>
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

async function sendSMS(phone: string, message: string, options?: SendSmsOptions) {
  return await TinaTelephony.sendSms(phone, message, options);
}

async function showSIM() {
  return await TinaTelephony.getSimInfo();
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
		paddingTop: Constants.statusBarHeight,
  },
  title: {
		fontSize: 20,
		fontWeight: 700,
		paddingBottom: 10,
		textAlign: 'center'
  },
  box_sms: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'space-around',
		paddingTop: 20,
  },
  box_top: {
    flex: 1,
    width: '100%',
  },
  box_bot: {
    flex: 1,
    width: '100%',
		borderTopWidth: 1,
    borderTopColor: '#CCC',
  },
  headerView: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  inputView: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    width: DEVICE_WIDTH - MARGIN*2,
    minWidth: 300,
    maxWidth: 400,
    marginVertical: 5,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  input: {
    flex: 1,
    color: "white",
    fontSize: Math.min(17, DEVICE_WIDTH * 0.04),
    backgroundColor: 'transparent',
		borderBottomColor: 'transparent',
    marginLeft: 10,
    paddingRight: 10,
    minHeight: 30,
  },
});
