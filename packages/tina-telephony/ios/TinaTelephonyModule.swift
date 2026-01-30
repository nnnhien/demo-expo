import ExpoModulesCore

public class TinaTelephonyModule: Module {
	
  public func definition() -> ModuleDefinition {
    Name("TinaTelephony")

		AsyncFunction("requestSimPermissionsAsync") { (promise: Promise) in
			return [
				"canAskAgain": false,
				"expires": nil,
				"granted": false,
				"status": nil
			]
		}

		AsyncFunction("requestSmsPermissionsAsync") { (promise: Promise) in
			return [
				"canAskAgain": false,
				"expires": 0,
				"granted": false,
				"status": "denied"
			]
		}

		AsyncFunction("getSimPermissionsAsync") { (promise: Promise) in
			return [
				"canAskAgain": false,
				"expires": 0,
				"granted": false,
				"status": "denied"
			]
		}

		AsyncFunction("getSmsPermissionsAsync") { (promise: Promise) in
			return [
				"canAskAgain": false,
				"expires": 0,
				"granted": false,
				"status": "denied"
			]
		}
		
		AsyncFunction("getSimInfo") { () -> [String: Any?] in
			return [
				"success": false,
				"error": "getSimInfo not supported on iOS",
				"data": nil
			]
		}
		
		AsyncFunction("sendSms") { (phone: String, message: String, options: [String: Any]?) -> [String: Any?] in
			return [
				"success": false,
				"error": "sendSms not supported on iOS",
				"data": nil
			]
		}
  }
}
