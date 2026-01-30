/* *********************************************
 * created: 2025-09-02 19:10
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

import { Platform } from 'react-native';
import * as Contacts from 'expo-contacts';
import * as KeepAwake from 'expo-keep-awake';
import * as SecureStore from 'expo-secure-store';
import { TinaTelephony } from 'tina-telephony';

export const TnTelephony = {
	/**
	 * query data
	 * @param {Object} args 
	 */
	async loadLibData(args) {
		let key = '', perms, retval = { success: false, error: null, data: null, dataByKey: null };
		if (typeof(args) === 'object' && typeof(args.key) === 'string') key = args.key;
		else if (typeof(args) === 'string') key = args;
		//
		retval.dataByKey = key.toLowerCase();
		try {
			switch (retval.dataByKey) {
				case 'sim':
				case 'sims':
					perms = await TnTelephony.checkSimPerm();
					if (perms.success) {
						const ret = await TinaTelephony.getSimInfo();
						Object.assign(retval, ret);
					} else {
						retval.error = perms.error;
					}
					break;
				case 'contact':
				case 'contacts':
					perms = await Contacts.requestPermissionsAsync();
					if (perms && perms.granted) {
						const { data } = await Contacts.getContactsAsync({
							fields: [Contacts.Fields.ID, Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Birthday, Contacts.Fields.NamePrefix],
						});
						retval.data = data;
						retval.success = true;
					} else {
						retval.error = "Allow the app to access your contacts to send messages";
					}
					break;
				default:
					retval.error = `No action (${key || 'unknown'}) performed`;
					break;
			}
		} catch(error) {
			console.warn(`loadLibData[${key}]:`, error);
			retval.error = error.message;
			retval.error = `loadLibData(${key || 'unknown'}) error: ${error.message}`;
		}
		return retval;
	},
	async sendSMS(data) {
		const perms = await TnTelephony.checkSmsPerm();
		if( !perms.success ) {
			return { success: false, error: perms.error, data: data };
		}
		const options = {
			subscriptionId: data.subId ?? data.subscriptionId ?? -1
		};
		let retval = await TinaTelephony.sendSms(data.phone, data.message, options);
		retval.data = data;
		return retval;
	},
	
	// permission
	async checkSimPerm() {
		let retval = { success: true, error: "" };
		if (TnTelephony.isSimAvailable) {
			return retval;
		}
		if (Platform.OS === 'ios') {
			retval = {success: false, error: 'SIM information not supported on iOS!'};
		}
		else {
			try {
				const permission = await TinaTelephony.getSimPermissionsAsync();
				if (!permission.granted) {
					const perms = await TinaTelephony.requestSimPermissionsAsync();
					if (!perms.granted) {
						retval = {success: false, error: 'Failed to request SIM Card permission!'};
					}
				}
			} catch(e) {
				retval = {success: false, error: 'Unable to request SIM card permission!!'};
				console.warn("checkSimPerm:", e);
			}
		}
		TnTelephony.isSimAvailable = retval.success;
		return retval;
	},
	async checkSmsPerm() {
		let retval = { success: true, error: "" };
		if (TnTelephony.isSmsAvailable) {
			return retval;
		}
		if (Platform.OS === 'ios') {
			retval = {success: false, error: 'Send SMS not supported on iOS!'};
		}
		else {
			try {
				const permission = await TinaTelephony.getSmsPermissionsAsync();
				if (!permission.granted) {
					const perms = await TinaTelephony.requestSmsPermissionsAsync();
					if (!perms.granted) {
						retval = {success: false, error: 'Failed to request Phone/SMS permission!'};
					}
				}
			} catch(e) {
				retval = {success: false, error: 'Unable to request Phone/SMS permission!!'};
				console.warn("checkSmsPerm:", e);
			}
		}
		TnTelephony.isSmsAvailable = retval.success;
		return retval;
	},
	
	isSimAvailable: false,
	isSmsAvailable: false
}

export const StoreData = {
	async save(key, data) {
		try {
			const value = { _dataType_: typeof data, data: data };
			await SecureStore.setItemAsync(key, JSON.stringify(value));
			return true;
		} catch (e) {
			console.warn(e);
		}
		return false;
	},
	async retrieve(key) {
		try {
			const jsonValue = await SecureStore.getItemAsync(key);
			if( jsonValue ) {
				const value = JSON.parse(jsonValue);
				if( typeof(value._dataType_) !== 'undefined' && typeof(value.data) !== 'undefined' ) {
					switch( value._dataType_ ) {
						case 'number': return Number(value.data);
						case 'boolean': return Boolean(value.data);
						default: return value.data;
					}
				}
			}
		} catch (e) {
			console.warn(e);
		}
		return null;
	},
	async remove(key) {
		try {
			await SecureStore.deleteItemAsync(key);
			return true;
		} catch (e) {
			console.warn(e);
		}
		return false;
	},

	/**
	 * 
	 * @param {Object} args 
	 */
	async process(args) {
		const { type, key, data=null } = args;
		let retval = { success: false, error: "", data: null };
		switch ( type ) {
			case 'set':
				retval.success = await StoreData.save(key, data);
				break;
			case 'get':
				retval.data = await StoreData.retrieve(key);
				retval.success = retval.data != null;
				break;
			case 'rem':
			case 'remove':
				retval.success = await StoreData.remove(key);
				break;
			default:
				retval.error = `Unknown type (${type || 'unknown'}) of DataStorage`;
				break;
		}
		return retval;
	}
}

export class sendRecursiveMessage {
	webview;
	dbManager;
	groupData = {};
	timeoutIDs = {};
	MAX_RETRY = 3; // max retry if send fails
	cacheRecipients = {};	// cache recipients for 30 records per mode
	isKeepAwakeActive = false;

	/**
	 * @param {WebView} webview react-native-webview
	 * @param {Database} dbManager from './Database.js'
	 */
	constructor(webview, dbManager) {
		this.webview = webview;
		this.dbManager = dbManager;
		this.groupData = {};
		this.timeoutIDs = {};
		this.cacheRecipients = {};	// cache recipients for 30 records per mode
		// Auto-recovery on init
		this.process().catch(error => console.warn('Auto-recovery failed:', error));
	}
	/**
	 * data storage key in SecureStore
	 */
	get RUNNING_KEY() {
    return 'running.group';
  }
	/**
	 * Process all modes, recover from storage if no data
	 * @param {Object} data 
	 */
	async process(data = null) {
		if (!data) {
			const result = await this.buildData({ type: 'get', mode: 'all', data: null });
			data = result.data || {}; // Get from storage
		}
		if (!data || typeof(data) !== 'object') {
			console.warn('Invalid data for process');
			return false;
		}
		this.groupData = data;
		// start call sending
		for (const [mode, item] of Object.entries(data)) {
			const { active, sendIndex, totalRecipients } = item;
			if (active) {
				if (sendIndex < totalRecipients) {
					// Check if timeout exists
					if (typeof(this.timeoutIDs[mode]) === 'undefined') {
						const delay = item.delay * 1000 * 60;
						this.timeoutIDs[mode] = setTimeout(() => this.sendMessage(mode, sendIndex, item, delay, 0), delay);
					}
				} else {
					this.groupData[mode]["active"] = false;
					// Remove and clear
					await this.sendingCompleted(mode, item);
				}
			}
		}
		return true;
	}
	
	async sendMessage(mode, sendIndex, item, delay, retryCount) {
		// mode is not available in this.groupData
		if (typeof(this.groupData[mode]) === 'undefined') {
			await this.sendingCompleted(mode, item);
			return;
		}
		const { send_type, recipients, totalRecipients } = item;
		let params, recipient = null, errorIndex = 0;
		try {
			// Get recipient
			if (send_type === 'strategy') {
				recipient = await this.getCacheRecipient(sendIndex, mode);
			} else {
				recipient = recipients[sendIndex] ?? null;
			}
			if (!recipient) throw new Error(`Invalid recipient at index ${sendIndex} of ${mode}`);
			// Send
			params = { action: 'sending', mode, item, recipient };
			this.injectJS(params);
			errorIndex = 2;
			// Next
			sendIndex++;
			this.groupData[mode]["sendIndex"] = item.sendIndex = sendIndex;
			// Periodic save every 10 sends
			if (sendIndex % 10 === 0) {
				await StoreData.save(this.RUNNING_KEY, this.groupData);
				errorIndex = 4;
			}
			// Completed
			if (sendIndex >= totalRecipients) {
				await this.sendingCompleted(mode, item);
				return;
			}
			// Schedule next
			this.timeoutIDs[mode] = setTimeout(() => this.sendMessage(mode, sendIndex, item, delay, 0), delay);
			errorIndex = 6;
		} catch (error) {
			console.warn(`Send failed for ${mode} [retry ${retryCount}]:`, error);
			if (errorIndex == 0) {
				// only retry before sent
				if (retryCount < this.MAX_RETRY) {
					// Retry after short delay
					this.timeoutIDs[mode] = setTimeout(() => this.sendMessage(mode, sendIndex, item, delay, retryCount + 1), 5000); // 5s retry delay
				} else {
					// Fail after max retry
					params = { action: 'failed', mode, item, recipient, error: error.message };
					this.injectJS(params);
					this.clearTimeoutForMode(mode);
				}
			} else if (errorIndex == 2) {
				await StoreData.save(this.RUNNING_KEY, this.groupData);
			}
		}
	}
	
	injectJS(params, callback = null) {
		if (!this.webview) {
			console.warn('WebView not ready for injectJS');
			return;
		}
		if (!callback || typeof(callback) !== 'string') callback = "LULO.handleMessage";
		try {
			this.webview.injectJavaScript(`${callback}( ${JSON.stringify(params)} );true;`);
		} catch (error) {
			console.warn('injectJS failed:', error);
		}
	}
	
	/**
	 * Handling running data
	 * @param {Object} args 
	 */
	async buildData(args) {
		const groupData = Object.keys(this.groupData).length > 0? this.groupData : (await StoreData.retrieve(this.RUNNING_KEY))?? {};
		const { type, mode, data } = args;
		let retval = { rebuild: false, success: true, error: "", data: {} };
		try {
			switch (type) {
				case 'set':
					// Validation
					if (!data || data.delay < .5) throw new Error('Invalid time delay');
					// Update totalRecipients for strategy
					if (data.send_type == 'strategy' && typeof(groupData[mode]) === 'undefined') {
						const sql = `SELECT COUNT(*) AS count FROM ${this.dbManager.ITableNames.send_list} WHERE mode_name = ?`;
						const result = await this.dbManager.execQuery({ source: sql, params: [mode], isSelect: true, firstRow: true });
						if (!result.success) throw new Error('Query count(recipient) failed');
						data.totalRecipients = result.rows?.count || 0;
					}
					if (data.totalRecipients < 1) throw new Error('Invalid recipient total');
					groupData[mode] = data;
					retval.rebuild = true;
					break;
				case 'get':
					if( mode && mode != 'all' ) {
						if( typeof(groupData[mode]) !== 'undefined' ) {
							retval.data = groupData[mode];
						} else {
							retval.success = false;
							retval.error = `Unknown mode (${mode || 'unknown'}) of Running`;
						}
					} else {
						retval.data = groupData;
					}
					break;
				case 'rem':
				case 'remove':
					if( typeof(groupData[mode]) !== 'undefined' ) {
						// remove all data
						if( data && data.removeData && groupData[mode]["send_type"] == 'strategy' ) {
							const result = await this.dbManager.processDynamicAction({ action: 'delete', tableName: this.dbManager.ITableNames.send_list, data: {mode_name: mode} });
							Object.assign(retval, result);
						}
						delete groupData[mode];
						retval.rebuild = true;
					}
					// cancel the next send
					this.clearTimeoutForMode(mode);
					break;
				default:
					throw new Error(`Unknown type (${type || 'unknown'})`);
			}
			if (retval.rebuild) {
				retval.data = groupData;
				this.groupData = groupData;
				await StoreData.save(this.RUNNING_KEY, groupData);
				// 
				retval.success = await this.process(groupData);
				if( !retval.success ) {
					retval.error = `Unable to schedule message sending from buildData()`;
				}
			}
		} catch (error) {
			retval.success = false;
			retval.error = error.message;
			console.error('buildData() failed:', error, retval);
		}
		return retval;
	}
	
	// Sending completed
	async sendingCompleted(mode, item) {
		const params = { action: 'completed', mode, item };
		this.injectJS(params);
		this.clearTimeoutForMode(mode);
		await this.toggleKeepAwake();
	}
	
	// Helper to cache recipients
	async getCacheRecipient(index, mode) {
		if( typeof(this.cacheRecipients[mode]) === 'undefined' ) {
			this.cacheRecipients[mode] = [];
		}
		if (this.cacheRecipients[mode].length == 0) {
			const params = { action: 'select', tableName: this.dbManager.ITableNames.send_list, data: { mode_name: mode, fields: ['ref_id', 'name', 'phone_number'], offset: index, limit: 30 } };
			const result = await this.dbManager.processDynamicAction(params);
			if (!result.success || !Array.isArray(result.data) || !result.data.length) {
				throw new Error(`No recipient found for ${mode} at index ${index} in DB`);
			}
			this.cacheRecipients[mode] = result.data;
		}
		const recipient = this.cacheRecipients[mode].shift();
		if (!recipient) {
			throw new Error(`Empty recipient cache for ${mode} at index ${index}`);
		}
		return recipient;
	}
	/**
	 * Toggle KeepAwake based on active modes
	 */
	async toggleKeepAwake() {
		try {
			const hasActive = this.hasActiveModes();
			if (hasActive && !this.isKeepAwakeActive) {
				await KeepAwake.activateKeepAwakeAsync();
				this.isKeepAwakeActive = true;
			} else if (!hasActive && this.isKeepAwakeActive) {
				await KeepAwake.deactivateKeepAwake();
				this.isKeepAwakeActive = false;
			}
		} catch (error) {
			console.warn('Toggle KeepAwake failed:', error);
		}
	}
	/**
	 * Check if any mode is active
	 * @returns {boolean} True if at least one mode is active
	 */
	hasActiveModes() {
		return Object.values(this.groupData).some(item => item.active === true);
	}
	// Helper to clear timeout
	clearTimeoutForMode(mode) {
		if (typeof(this.timeoutIDs[mode]) !== 'undefined') {
			clearTimeout(this.timeoutIDs[mode]);
			delete this.timeoutIDs[mode];
		}
	}
	// Helper to Stop all timeouts
	async stopAll() {
		Object.keys(this.timeoutIDs).forEach(mode => this.clearTimeoutForMode(mode));
		await this.toggleKeepAwake();
	}
	/**
	 * Helper to Unmount component: componentWillUnmount()  
	 * clear all timeouts and update current data to SecureStore
	 */
	async deactivateAll() {
		await this.stopAll();
		await StoreData.save(this.RUNNING_KEY, this.groupData);
	}
}