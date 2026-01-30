import {
	AndroidConfig,
	type ConfigPlugin,
	createRunOncePlugin,
} from 'expo/config-plugins';

const pkg = require('tina-telephony/package.json');
const SIM_USAGE = 'Allow $(PRODUCT_NAME) to access your SIM card';
const SMS_USAGE = 'Allow $(PRODUCT_NAME) to send SMS';

const withTinaTelephony: ConfigPlugin<
	{
		simPermission?: string | false;
		smsPermission?: string | false;
	} | void
> = (config, { simPermission = SIM_USAGE, smsPermission = SMS_USAGE } = {}) => {
	config = AndroidConfig.Permissions.withPermissions(
		config,
		[
			'android.permission.READ_PHONE_STATE',
			'android.permission.SEND_SMS',
		].filter(Boolean) as string[]
	);

	return config;
};

export default createRunOncePlugin(withTinaTelephony, pkg.name, pkg.version);
