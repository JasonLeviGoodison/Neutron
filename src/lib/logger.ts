class DatadogLogger {
  static initialize(_isPackaged: boolean) {}
  static setUserId(_userId: string) {}
  static info(message: string) {
    console.log(message);
  }
  static error(message: string) {
    console.error(message);
  }
}

export default DatadogLogger;
