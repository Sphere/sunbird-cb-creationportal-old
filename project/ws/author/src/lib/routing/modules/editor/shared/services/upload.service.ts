import {
  // CONTENT_BASE,
  CONTENT_VIDEO_ENCODE,
  CONTENT_BASE_ENCODE,
  // CONTENT_BASE_ZIP,
} from '@ws/author/src/lib/constants/apiEndpoints'

import { NSApiRequest } from '@ws/author/src/lib/interface/apiRequest'

import { UploadSent } from '@ws/author/src/lib/services/loader.service'
import { Injectable } from '@angular/core'

import { Observable } from 'rxjs'
import { filter, map, tap } from 'rxjs/operators'

import { ApiService } from '@ws/author/src/lib/modules/shared/services/api.service'

import { NSApiResponse } from '@ws/author/src/lib/interface//apiResponse'

import { AccessControlService } from '@ws/author/src/lib/modules/shared/services/access-control.service'

import { FIXED_FILE_NAME } from '../../../../../constants/upload'

import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http'

import { ConfigurationsService } from '@ws-widget/utils'

const PROTECTED_SLAG_V8 = '/apis/protected/v8'

const API_END_POINTS = {
  CATALOG_AUTHORING: `${PROTECTED_SLAG_V8}/social/catalog`,
}
@Injectable()
export class UploadService {
  constructor(
    private apiService: ApiService,
    private accessService: AccessControlService,
    private http: HttpClient,
    private configSvc: ConfigurationsService,
  ) {}

  // upload(
  //   data: FormData,
  //   contentData: NSApiRequest.IContentData,
  //   options?: any,
  //   isZip = false,
  // ): Observable<NSApiResponse.IFileApiResponse> {
  //   if (isZip) {
  //     return this.zipUpload(data, contentData, options)
  //   }
  //   const file = data.get('content') as File
  //   let fileName = file.name
  //   if (FIXED_FILE_NAME.indexOf(fileName) < 0) {
  //     fileName = this.appendToFilename(fileName)
  //   }
  //   const newFormData = new FormData()
  //   newFormData.append('content', file, fileName)
  //   return this.apiService.post<NSApiResponse.IFileApiResponse>(
  //     // tslint:disable-next-line:max-line-length
  // '${CONTENT_BASE}${this.accessService.rootOrg.replace(/ /g, '_')}
  // /${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}',
  //     newFormData,
  //     false,
  //     options,
  //   )
  // }

  // zipUpload(
  //   data: FormData,
  //   contentData: NSApiRequest.IContentData,
  //   options?: any,
  // ): Observable<NSApiResponse.IFileApiResponse> {
  //   return this.apiService.post<NSApiResponse.IFileApiResponse>(
  //     // tslint:disable-next-line:max-line-length
  //     '${CONTENT_BASE_ZIP}${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/
  // Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}',
  //     data,
  //     false,
  //     options,
  //   )
  // }

  // encodedUpload(
  //   data: any,
  //   fileName: string,
  //   contentData: NSApiRequest.IContentData,
  // ): Observable<NSApiResponse.IFileApiResponse> {
  //   return this.apiService.post<NSApiResponse.IFileApiResponse>(
  //     `${CONTENT_BASE_ENCODE}`,
  //     {
  //       fileName,
  //       text: this.apiService.base64(CONTENT_BASE_ENCODE, data).data,
  //       // tslint:disable-next-line:max-line-length
  //       location: '${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/
  // Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}',
  //     },
  //     false,
  //   )
  // }
  templateToBatch(data: any): Observable<any> {
    return this.apiService.patch<any>(
      // tslint:disable-next-line:max-line-length
      // ${CONTENT_BASE}${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}
      `apis/protected/v8/creatorCertificateTemplate/template/add`,
      data,
    )
  }
  /**
   * Uploads a resource's file. With `onProgress`, the share of the file sent so far (0-100) is
   * reported as it goes -- the request is the same, and the observable still emits only the
   * response body, so callers are unchanged.
   */
  upload(
    data: FormData,
    contentData: NSApiRequest.IContentData,
    options?: any,
    isZip = false,
    onProgress?: (percent: number, sent: UploadSent) => void,
  ): Observable<any> {
    if (isZip) {
      // return this.zipUpload(data, contentData, options)
    }
    const file = data.get('content') as File
    let fileName = file.name
    if (FIXED_FILE_NAME.indexOf(fileName) < 0) {
      fileName = this.appendToFilename(fileName)
    }
    const newFormData = new FormData()
    newFormData.append('data', file, fileName)
    const url = `apis/proxies/v8/upload/action/content/v3/upload/${contentData.contentId}`
    if (onProgress) {
      return this.http.post<any>(url, newFormData, { ...(options || {}), reportProgress: true, observe: 'events' }).pipe(
        tap((event: HttpEvent<any>) => {
          if (event.type === HttpEventType.UploadProgress) {
            // Without a known size (rare) the bytes sent are all there is: count it as under way.
            const percent = event.total ? (event.loaded / event.total) * 100 : 0
            onProgress(Math.min(100, percent), { loaded: event.loaded, total: event.total, name: file.name })
          }
        }),
        filter((event: HttpEvent<any>) => event.type === HttpEventType.Response),
        map((event: any) => event.body),
      )
    }
    return this.apiService.post<any>(
      // tslint:disable-next-line:max-line-length
      // ${CONTENT_BASE}${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}
      url,
      newFormData,
      false,
      options,
    )
  }

  zipUpload(data: FormData, contentData: NSApiRequest.IContentData, options?: any): Observable<NSApiResponse.IFileApiResponseV2> {
    return this.apiService.post<NSApiResponse.IFileApiResponseV2>(
      // tslint:disable-next-line:max-line-length
      // `${CONTENT_BASE_ZIP}${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}`,
      `apis/proxies/v8/upload/action/content/v3/upload/${contentData.contentId}`,
      data,
      false,
      options,
    )
  }

  encodedUpload(data: any, fileName: string, contentData: NSApiRequest.IContentData): Observable<NSApiResponse.IFileApiResponse> {
    return this.apiService.post<NSApiResponse.IFileApiResponse>(
      `${CONTENT_BASE_ENCODE}`,
      {
        fileName,
        text: this.apiService.base64(CONTENT_BASE_ENCODE, data).data,
        // tslint:disable-next-line:max-line-length
        location: `${this.accessService.rootOrg.replaceAll(/ /g, '_')}/${this.accessService.org.replaceAll(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}`,
      },
      false,
    )
  }

  encodedUploadAWS(data: any, fileName: string, contentData: NSApiRequest.IContentData): Observable<NSApiResponse.IFileApiResponse> {
    // return this.apiService.post<NSApiResponse.IFileApiResponse>(
    //   `${CONTENT_BASE_ENCODE}`,
    //   {
    //     fileName,
    //     text: this.apiService.base64(CONTENT_BASE_ENCODE, data).data,
    //     // tslint:disable-next-line:max-line-length
    //     location: `${this.accessService.rootOrg.replace(/ /g, '_')}/
    //    ${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}
    //    ${contentData.contentType}`,
    //   },
    //   false,
    // )
    const file = data.get('content') as File
    // file.name = fileName
    // if (FIXED_FILE_NAME.indexOf(fileName) < 0) {
    //   fileName = this.appendToFilename(fileName)
    // }
    const newFormData = new FormData()
    newFormData.append('data', file, fileName)
    return this.apiService.post<NSApiResponse.IFileApiResponseV2>(
      // tslint:disable-next-line:max-line-length
      // ${CONTENT_BASE}${this.accessService.rootOrg.replace(/ /g, '_')}/${this.accessService.org.replace(/ /g, '_')}/Public/${contentData.contentId.replace('.img', '')}${contentData.contentType}
      `apis/proxies/v8/upload/action/content/v3/upload/${contentData.contentId}`,
      newFormData,
      false,
      null,
    )
  }

  startEncoding(url: string, id: string): Observable<any> {
    return this.apiService.post(CONTENT_VIDEO_ENCODE + id.replace('.img', ''), {
      authArtifactURL: url,
    })
  }

  appendToFilename(filename: string) {
    const timeStamp = new Date().getTime()
    const dotIndex = filename.lastIndexOf('.')
    if (dotIndex === -1) {
      return filename + timeStamp
    }
    return filename.substring(0, dotIndex) + timeStamp + filename.substring(dotIndex)
  }

  fetchCatalog(): Observable<any> {
    return this.http.post(`${API_END_POINTS.CATALOG_AUTHORING}`, {
      rootOrg: this.configSvc.rootOrg,
      org: this.configSvc.org,
    })
  }
}
