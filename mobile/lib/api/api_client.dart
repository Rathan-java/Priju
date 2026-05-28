import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../models/product.dart';

class ApiException implements Exception {
  final int? status;
  final String message;
  ApiException(this.status, this.message);
  @override
  String toString() => 'ApiException(${status ?? '-'}, $message)';
}

class UploadUrlResponse {
  final String uploadUrl;
  final String publicUrl;
  final String objectKey;
  UploadUrlResponse({
    required this.uploadUrl,
    required this.publicUrl,
    required this.objectKey,
  });
}

class ApiClient {
  final String baseUrl;
  ApiClient({String? baseUrl}) : baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Map<String, String> _adminHeaders(String token, {bool json = true}) => {
        if (json) 'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      };

  Future<List<Product>> listProducts() async {
    final res = await http.get(_uri('/api/products'));
    if (res.statusCode != 200) {
      throw ApiException(res.statusCode, 'failed to load products');
    }
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    final list = (body['products'] as List).cast<Map<String, dynamic>>();
    return list.map(Product.fromJson).toList();
  }

  /// Verifies a token is accepted by calling a protected endpoint.
  /// We use upload-url with an obviously-throwaway filename — if the server
  /// returns 200 the token is valid; if 401, it's not.
  Future<bool> verifyAdminToken(String token) async {
    final res = await http.post(
      _uri('/api/products/upload-url'),
      headers: _adminHeaders(token),
      body: jsonEncode({'filename': 'verify-token-probe.bin'}),
    );
    if (res.statusCode == 200) return true;
    if (res.statusCode == 401) return false;
    throw ApiException(res.statusCode, 'verify failed: ${res.body}');
  }

  Future<UploadUrlResponse> requestUploadUrl({
    required String filename,
    required String token,
  }) async {
    final res = await http.post(
      _uri('/api/products/upload-url'),
      headers: _adminHeaders(token),
      body: jsonEncode({'filename': filename}),
    );
    if (res.statusCode != 200) {
      throw ApiException(res.statusCode, 'upload-url failed: ${res.body}');
    }
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    return UploadUrlResponse(
      uploadUrl: body['uploadUrl'] as String,
      publicUrl: body['publicUrl'] as String,
      objectKey: body['objectKey'] as String,
    );
  }

  /// Uploads file bytes directly to OCI Object Storage via the PAR URL.
  Future<void> uploadToPar({
    required String uploadUrl,
    required File file,
    String contentType = 'application/octet-stream',
  }) async {
    final bytes = await file.readAsBytes();
    final res = await http.put(
      Uri.parse(uploadUrl),
      headers: {'Content-Type': contentType},
      body: bytes,
    );
    if (res.statusCode >= 200 && res.statusCode < 300) return;
    throw ApiException(res.statusCode, 'object upload failed: ${res.body}');
  }

  Future<Product> createProduct({
    required String name,
    required String description,
    required String imageUrl,
    required String imageKey,
    required String token,
  }) async {
    final res = await http.post(
      _uri('/api/products'),
      headers: _adminHeaders(token),
      body: jsonEncode({
        'name': name,
        'description': description,
        'image_url': imageUrl,
        'image_key': imageKey,
      }),
    );
    if (res.statusCode != 201) {
      throw ApiException(res.statusCode, 'create failed: ${res.body}');
    }
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    return Product.fromJson(body['product'] as Map<String, dynamic>);
  }

  Future<void> deleteProduct({required String id, required String token}) async {
    final res = await http.delete(
      _uri('/api/products/$id'),
      headers: _adminHeaders(token, json: false),
    );
    if (res.statusCode != 200) {
      throw ApiException(res.statusCode, 'delete failed: ${res.body}');
    }
  }
}
