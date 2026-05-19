/** Model.ResponseModel.PermissionManagement.SysActivityResponse */
export interface SysActivityResponse {
  id: string;
  code: string;
  name: string;
  description?: string;
  applicationName?: string;
  createdDate: Date;
  creator?: string;
}
