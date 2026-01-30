/* *********************************************
 * created: 2025-09-02 19:10
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

let incomSoft_config = {
	SITE_URL: 'https://demoaibizsell.incomsoft.vn/',
	APP_KEY: 'incomSoft_AIBizSell',
	type: 'incomSoftApp',
	version: '0.0.2',
	WebParams: null,
	WebPageURL: null,
	databaseName: 'aibizsell'
};
incomSoft_config.WebParams = 'index.php?appMobile=lulo&appCustomer=1&app_key='+ incomSoft_config.APP_KEY +'&appVersion='+ incomSoft_config.version;
incomSoft_config.WebPageURL = incomSoft_config.SITE_URL + incomSoft_config.WebParams;

export default incomSoft_config;