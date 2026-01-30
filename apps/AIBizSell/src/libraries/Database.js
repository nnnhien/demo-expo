/* *********************************************
 * created: 2025-09-02 19:10
 * created by: thuyqt <thuy.tranquan@gmail.com>
 * ****************************************** */

import * as SQLite from 'expo-sqlite';
import incomSoft_config from '../constants/config';

const databaseName = incomSoft_config.databaseName;
export const ITableNames = { customers: "customers", send_list: "send_list" };

/**
 * @var {SQLite.SQLiteDatabase} db
 */
let db;

// Initialize Database and Create Tables
export const initDatabase = async () => {
	try {
		db = await SQLite.openDatabaseAsync(databaseName);
		await db.execAsync('PRAGMA journal_mode = WAL');
		try {
			// Check if tables exist
			const checkCustomers = await db.getFirstAsync(`SELECT name FROM sqlite_master WHERE type='table' AND name='${ITableNames.customers}';`);
		//	const checkSendList = await db.getFirstAsync(`SELECT name FROM sqlite_master WHERE type='table' AND name='${ITableNames.send_list}';`);
			if (!checkCustomers) {
				await db.execAsync(`
					CREATE TABLE IF NOT EXISTS ${ITableNames.customers} (
						id INTEGER PRIMARY KEY AUTOINCREMENT,
						name TEXT,
						salutation TEXT,
						birthday TEXT,
						phone_number TEXT NOT NULL,
						purchase_date TEXT,
						products TEXT,
						other_i1 TEXT,
						other_i2 TEXT,
						modified_date TEXT
					);
					CREATE TABLE IF NOT EXISTS ${ITableNames.send_list} (
						ref_id TEXT NOT NULL,
						mode_name TEXT NOT NULL,
						name TEXT,
						phone_number TEXT,
						select_date TEXT,
						time_sent TEXT,
						result_status CHAR(1),
						result_reason TEXT
					);
					CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_phone ON ${ITableNames.customers}(phone_number);
					CREATE INDEX IF NOT EXISTS idx_customers_name ON ${ITableNames.customers}(name);
					CREATE INDEX IF NOT EXISTS idx_send_list_ref ON ${ITableNames.send_list}(ref_id);
					CREATE INDEX IF NOT EXISTS idx_send_list_mode ON ${ITableNames.send_list}(mode_name);
					CREATE INDEX IF NOT EXISTS idx_send_list_phone ON ${ITableNames.send_list}(phone_number);
					CREATE INDEX IF NOT EXISTS idx_send_list_name ON ${ITableNames.send_list}(name);
				`);
		//		console.log('Tables created successfully');
			} else {
		//		console.log('Tables already created');
			}
		} catch (error) {
			throw error;
		}
		return db;
	} catch (error) {
		throw error;
	}
};

// Helper function to format current date-time as YYYY-MM-DD HH:MM:SS
export const getCurrentDateTime = () => {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	const hours = String(now.getHours()).padStart(2, '0');
	const minutes = String(now.getMinutes()).padStart(2, '0');
	const seconds = String(now.getSeconds()).padStart(2, '0');
	return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

// Helper to build dynamic SET clauses and params for UPDATE
const buildUpdateClauses = (data, tableName) => {
	let setClauses = [], params = [], fields = [];
	// check
	if (tableName === ITableNames.send_list) {
		fields = ['name', 'phone_number', 'select_date', 'time_sent', 'result_status', 'result_reason'];
	} else if (tableName === ITableNames.customers) {
		fields = ['name', 'salutation', 'birthday', 'phone_number', 'purchase_date', 'products', 'other_i1', 'other_i2'];
		setClauses.push('modified_date = ?');
		params.push(getCurrentDateTime());
	} else {
		throw new Error(`Invalid tableName (${tableName || 'unknown'}) for buildUpdateClauses()`);
	}
	fields.forEach((field) => {
		if (data[field] !== undefined) {
			setClauses.push(`${field} = ?`);
			params.push(data[field]);
		}
	});
	return { setClauses, params };
};

// INSERT or UPDATE bulk customers
export const insertCustomer = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	const current_date = getCurrentDateTime();
	const statement = await db.prepareAsync(
		`INSERT INTO ${ITableNames.customers} (name, salutation, birthday, phone_number, purchase_date, products, other_i1, other_i2, modified_date)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);
	try {
		for (const data of dataArray) {
			let targetId = typeof(data.id) !== 'undefined' && data.id ? Number(data.id) : null;
			const { phone_number } = data;
			let subResult = { id: targetId || null, action: 'error', error: null };
			try {
				if (targetId && targetId > 0) {
					const { setClauses, params } = buildUpdateClauses(data, ITableNames.customers);
					if (setClauses.length > 1) {
						const sql = `UPDATE ${ITableNames.customers} SET ${setClauses.join(', ')} WHERE id = ?;`;
						params.push(targetId);
						await db.runAsync(sql, params);
						subResult = { id: targetId, action: 'update', error: '' };
					} else {
						subResult.error = 'No fields to update';
					}
				} else {
					if (!phone_number) {
						subResult.error = 'Missing phone_number for insert';
					} else {
						const firstRow = await db.getFirstAsync(`SELECT id FROM ${ITableNames.customers} WHERE phone_number = ?`, phone_number);
						if (firstRow && firstRow.id) {
							const existingId = firstRow.id;
							const { setClauses, params } = buildUpdateClauses(data, ITableNames.customers);
							if (setClauses.length > 1) {
								const sql = `UPDATE ${ITableNames.customers} SET ${setClauses.join(', ')} WHERE id = ?;`;
								params.push(existingId);
								await db.runAsync(sql, params);
								subResult = { id: existingId, action: 'update', error: '' };
							} else {
								subResult.error = 'No fields to update';
							}
						} else {
							const { name='', salutation='', birthday='', purchase_date='', products='', other_i1='', other_i2='' } = data;
							const result = await statement.executeAsync([name, salutation, birthday, phone_number, purchase_date, products, other_i1, other_i2, current_date]);
							const insertId = result.lastInsertRowId;
							subResult = { id: insertId, action: 'insert', error: '' };
						}
					}
				}
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (subResult.action == 'error') {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	} finally {
		await statement.finalizeAsync();
	}
	return results;
};

// INSERT bulk send_list
export const insertSendList = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	const current_date = getCurrentDateTime();
	const statement = await db.prepareAsync(
		`INSERT INTO ${ITableNames.send_list} (ref_id, mode_name, name, phone_number, select_date, time_sent, result_status, result_reason)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
	);
	try {
		for (const data of dataArray) {
			const { ref_id, mode_name, name='', phone_number='', select_date='', time_sent='', result_status='', result_reason='' } = data;
			let subResult = { ref_id, mode_name, action: 'error', error: null };
			try {
				if (!ref_id || !mode_name) {
					subResult.error = 'Missing required ref_id or mode_name';
				} else {
					await statement.executeAsync([ref_id, mode_name, name, phone_number, select_date?? current_date, time_sent, result_status, result_reason]);
					subResult.action = 'insert';
					subResult.error = '';
				}
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (subResult.action == 'error') {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	} finally {
		await statement.finalizeAsync();
	}
	return results;
};

// UPDATE customers
export const updateCustomer = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	try {
		for (const data of dataArray) {
			let subResult = { success: false, error: null };
			try {
				if (!data.id && !data.phone_number) {
					throw new Error('Missing id or phone_number for update customers');
				}
				let updateId = data.id;
				if (!updateId) {
					const firstRow = await db.getFirstAsync(`SELECT id FROM ${ITableNames.customers} WHERE phone_number = ?`, data.phone_number);
					if (firstRow && firstRow.id) {
						updateId = firstRow.id;
					} else {
						throw new Error('No record found for phone_number');
					}
				}
				const { setClauses, params } = buildUpdateClauses(data, ITableNames.customers);
				// At least modified_date
				if (setClauses.length > 1) {
					const sql = `UPDATE ${ITableNames.customers} SET ${setClauses.join(', ')} WHERE id = ?;`;
					params.push(updateId);
					await db.runAsync(sql, params);
					subResult = { success: true, id: updateId };
				} else {
					subResult.error = 'No fields to update';
				}
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (!subResult.success) {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	}
	return results;
};

// UPDATE send_list
export const updateSendList = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	try {
		for (const data of dataArray) {
			let subResult = { success: false, error: null };
			try {
				if (!data.ref_id || !data.mode_name) {
					throw new Error('Missing ref_id or mode_name for update send_list');
				}
				const { setClauses, params } = buildUpdateClauses(data, ITableNames.send_list);
				if (setClauses.length > 0) {
					const sql = `UPDATE ${ITableNames.send_list} SET ${setClauses.join(', ')} WHERE ref_id = ? AND mode_name = ?;`;
					params.push(data.ref_id, data.mode_name);
					await db.runAsync(sql, params);
					subResult = { success: true, ref_id: data.ref_id, mode_name: data.mode_name };
				} else {
					subResult.error = 'No fields to update';
				}
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (!subResult.success) {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	}
	return results;
};

// DELETE customers
export const deleteCustomer = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	const statement = await db.prepareAsync(
		`DELETE FROM ${ITableNames.customers} WHERE id = ?`
	);
	try {
		for (const data of dataArray) {
			let subResult = { success: false, error: null };
			try {
				if (!data.id) {
					throw new Error('Missing id for delete customers');
				}
				await statement.executeAsync(data.id);
				subResult = { success: true, id: data.id };
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (!subResult.success) {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	} finally {
		await statement.finalizeAsync();
	}
	return results;
};

// DELETE send_list
export const deleteSendList = async (inputData) => {
	const dataArray = Array.isArray(inputData) ? inputData : [inputData];
	const results = { success: 0, failed: 0, data: [] };
	try {
		for (const data of dataArray) {
			let subResult = { success: false, error: null };
			try {
				if (!data.mode_name) {
					throw new Error('Missing mode_name for delete send_list');
				}
				let sql = `DELETE FROM ${ITableNames.send_list} WHERE mode_name = ?`;
				let params = [data.mode_name];
				if (data.ref_id) {
					sql += ` AND ref_id = ?`;
					params.push(data.ref_id);
				}
				await db.runAsync(sql, params);
				subResult = { success: true, mode_name: data.mode_name, ref_id: data.ref_id || null };
			} catch (innerError) {
				subResult.error = innerError.message;
			}
			if (!subResult.success) {
				results.failed++;
			} else {
				results.success++;
			}
			results.data.push(subResult);
		}
	} catch (error) {
		throw error;
	}
	return results;
};

// SELECT customers
export const selectCustomers = async (inputData) => {
	const data = Array.isArray(inputData) ? inputData[0] : inputData;
	const { id, name, phone_number, products, fields = '*', limit = 20, offset = 0, orderBy = 'name, phone_number ASC' } = data;
	const select = Array.isArray(fields) ? fields.join(',') : fields;
	let conditions = [];
	let params = [];

	if (id) {
		conditions.push('id = ?');
		params.push(id);
	}
	if (name) {
		conditions.push('name LIKE ?');
		params.push(`%${name}%`);
	}
	if (phone_number) {
		conditions.push('phone_number LIKE ?');
		params.push(`%${phone_number}%`);
	}
	if (products) {
		conditions.push('products LIKE ?');
		params.push(`%${products}%`);
	}

	const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
	const sql = `SELECT ${select} FROM ${ITableNames.customers} ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?;`;
	params.push(limit, offset);

	try {
		const rows = await db.getAllAsync(sql, params);
		const total = (await db.getFirstAsync(`SELECT COUNT(id) AS count FROM ${ITableNames.customers} ${whereClause}`, params))?.count || 0;
		return { rows, total }; // Return rows and total count
	} catch (error) {
		throw error;
	}
};

// SELECT send_list
export const selectSendList = async (inputData) => {
	const data = Array.isArray(inputData) ? inputData[0] : inputData;
	const { ref_id, mode_name, name, phone_number, result_status, fields = '*', limit = 20, offset = 0, orderBy = 'name, phone_number ASC' } = data;
	const select = Array.isArray(fields) ? fields.join(',') : fields;
	let conditions = [];
	let params = [];

	if (!mode_name) {
		throw new Error('Missing required mode_name');
	}
	conditions.push('mode_name = ?');
	params.push(mode_name);

	if (ref_id) {
		conditions.push('ref_id = ?');
		params.push(ref_id);
	}
	if (name) {
		conditions.push('name LIKE ?');
		params.push(`%${name}%`);
	}
	if (phone_number) {
		conditions.push('phone_number LIKE ?');
		params.push(`%${phone_number}%`);
	}
	if (result_status) {
		conditions.push('result_status = ?');
		params.push(result_status);
	}

	const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
	const sql = `SELECT ${select} FROM ${ITableNames.send_list} ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?;`;
	params.push(limit, offset);
	
	try {
		const rows = await db.getAllAsync(sql, params);
		const total = (await db.getFirstAsync(`SELECT COUNT(ref_id) AS count FROM ${ITableNames.send_list} ${whereClause}`, params))?.count || 0;
		return { rows, total }; // Return rows and total count
	} catch (error) {
		throw error;
	}
};

// INSERT send_list SELECT * FROM customers
export const insertSendListByCustomer = async (inputData) => {
	const data = Array.isArray(inputData) ? inputData[0] : inputData;
	const { mode_name, select_date } = data;
	try {
		if (!mode_name || !select_date) {
			throw new Error('Missing mode_name or select_date');
		}
		// Delete old data from send_list where mode_name matches
		const deleteSql = `DELETE FROM ${ITableNames.send_list} WHERE mode_name = ?;`;
		await db.runAsync(deleteSql, [mode_name]);

		// Insert new data into send_list from customers
		const insertSql = `
			INSERT INTO ${ITableNames.send_list} (ref_id, mode_name, name, phone_number, select_date, result_status)
			SELECT id, ?, name, phone_number, ?, ? FROM ${ITableNames.customers};
		`;
		const result = await db.runAsync(insertSql, [mode_name, select_date, '0']);

		return { success: true, changes: result.changes };
	} catch (error) {
		throw error;
	}
};

// TRUNCATE table (delete all data, optional reset AUTO_INCREMENT)
export const truncateTable = async (tableName, resetAutoIncrement = false) => {
	if (!(tableName in ITableNames)) {
		throw new Error(`Invalid tableName: ${tableName}`);
	}
	try {
		let result;
		if (resetAutoIncrement && tableName === ITableNames.customers) {
			await db.withTransactionAsync(async () => {
				result = await db.runAsync(`DELETE FROM ${tableName};`, []);
				await db.runAsync(`DELETE FROM sqlite_sequence WHERE name = ?;`, [tableName]);
			});
		} else {
			result = await db.runAsync(`DELETE FROM ${tableName};`, []);
		}
		return { success: true, error: null, changes: result?.changes?? 0 };
	} catch (error) {
		return { success: false, error: error.message, changes: 0 };
	}
};

// EXECUTE arbitrary queries
export const execQuery = async (inputData) => {
	const sql = Array.isArray(inputData) ? inputData[0] : inputData;
	let retval = { success: true, error: null, changes: 0, rows: null };
	try {
		let result = null, isSelect = false;
		if( typeof(sql) === 'string' ) {
			isSelect = sql.trim().substring(0, 6).toUpperCase() == 'SELECT';
			if (isSelect) {
				result = await db.getAllAsync(sql);
			} else {
				result = await db.runAsync(sql);
			}
		} else if( typeof(sql.source) === 'string' && typeof(sql.params) !== 'undefined' ) {
			if (typeof(sql.isSelect) !== 'undefined' && sql.isSelect) {
				isSelect = true;
				if (typeof(sql.firstRow) !== 'undefined' && sql.firstRow) {
					result = await db.getFirstAsync(sql.source, sql.params);
				} else {
					result = await db.getAllAsync(sql.source, sql.params);
				}
			} else {
				result = await db.runAsync(sql.source, sql.params);
			}
		} else {
			retval.success = false;
			retval.error = `Invalid sql (${typeof sql}) parameter`;
		}
		if (result) {
			if( isSelect ) {
				retval.rows = result;
			} else {
				retval.changes = result?.changes?? 0;
			}
		}
	} catch (error) {
		retval.success = false;
		retval.error = error.message;
	}
	return retval;
};

// Unified handler for all DB actions
export const processDynamicAction = async (args) => {
	const { tableName, action, data, callbackFunc=null } = args;
	let retval = { success: false, error: null, total: 0, failed: 0, data: null, subAction: action?.toLowerCase() || 'unknown', dataByKey: `${tableName}.${action}`, callbackFunc };
	
	let result = true;
	try {
		if (!(tableName in ITableNames)) {
			throw new Error(`Invalid tableName: ${tableName}`);
		}
		if (!data || (typeof data !== 'object' && !Array.isArray(data))) {
			throw new Error(`Missing or invalid data: ${typeof data}`);
		}
		let rs = null;
		switch (retval.subAction) {
			case 'insert':
				if (tableName === ITableNames.customers) {
					rs = await insertCustomer(data);
				} else if (tableName === ITableNames.send_list) {
					rs = await insertSendList(data);
				}
				break;
			case 'update':
				if (tableName === ITableNames.customers) {
					rs = await updateCustomer(data);
				} else if (tableName === ITableNames.send_list) {
					rs = await updateSendList(data);
				}
				break;
			case 'delete':
				if (tableName === ITableNames.customers) {
					rs = await deleteCustomer(data);
				} else if (tableName === ITableNames.send_list) {
					rs = await deleteSendList(data);
				}
				break;
			case 'select':
				if( tableName == ITableNames.customers ) {
					rs = await selectCustomers(data);
				} else if( tableName == ITableNames.send_list ) {
					rs = await selectSendList(data);
				}
				break;
			case 'insertall':
				if (tableName === ITableNames.send_list) {
					rs = await insertSendListByCustomer(data);
				} else {
					result = false;
					retval.error = `Accept only tableName (send_list), passed: ${tableName}`;
				}
				break;
			case 'truncate':
				rs = await truncateTable(tableName, data.resetAutoIncrement || false);
				if (!rs.success) {
					result = false;
					retval.error = rs.error;
				}
				break;
			case 'query':
				rs = await execQuery(data);
				if (rs.success) {
					retval.data = rs.rows;
				} else {
					result = false;
					retval.error = rs.error;
				}
				break;
			default:
				result = false;
				retval.error = `Invalid action: ${action}`;
		}
		// update retval
		if (rs)
			switch (retval.subAction) {
				case 'insert':
				case 'update':
				case 'delete':
					retval.total = rs.success;
					retval.failed = rs.failed;
					break;
				case 'select':
					retval.data = rs.rows;
					retval.total = rs.total;
					break;
				case 'insertall':
				case 'truncate':
				case 'query':
					retval.total = rs.changes;
					break;
			}
	} catch (error) {
		result = false;
		retval.error = error.message;
	}
	if (!result) {
		retval.error = retval.error || 'No action performed';
	} else {
		retval.success = true;
	}
	return retval;
};
