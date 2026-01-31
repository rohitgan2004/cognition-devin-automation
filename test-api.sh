#!/bin/bash

# Load environment variables from .env
export $(grep -v '^#' .env | xargs)

echo "Testing Devin API Key..."
echo "========================"

# Test by listing sessions (lightweight API call)
response=$(curl -s -w "\n%{http_code}" \
  -X GET "https://api.devin.ai/v1/sessions?limit=1" \
  -H "Authorization: Bearer $DEVIN_API_KEY" \
  -H "Content-Type: application/json")

# Extract HTTP status code (last line)
http_code=$(echo "$response" | tail -n1)
# Extract body (everything except last line)
body=$(echo "$response" | sed '$d')

echo ""
echo "HTTP Status: $http_code"
echo ""

if [ "$http_code" = "200" ]; then
  echo "SUCCESS: Devin API key is valid!"
  echo ""
  echo "Response preview:"
  echo "$body" | head -c 500
  echo ""
elif [ "$http_code" = "401" ]; then
  echo "ERROR: Unauthorized - API key is invalid or expired"
  echo "Please check your DEVIN_API_KEY in .env"
elif [ "$http_code" = "403" ]; then
  echo "ERROR: Forbidden - API key doesn't have required permissions"
else
  echo "ERROR: Unexpected response"
  echo "Body: $body"
fi

echo ""
echo "========================"
echo ""
echo "Testing GitHub Token..."
echo "========================"

response=$(curl -s -w "\n%{http_code}" \
  -X GET "https://api.github.com/user" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github.v3+json")

http_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | sed '$d')

echo ""
echo "HTTP Status: $http_code"
echo ""

if [ "$http_code" = "200" ]; then
  username=$(echo "$body" | grep -o '"login":"[^"]*"' | cut -d'"' -f4)
  echo "SUCCESS: GitHub token is valid!"
  echo "Authenticated as: $username"
elif [ "$http_code" = "401" ]; then
  echo "ERROR: Unauthorized - GitHub token is invalid or expired"
  echo "Please check your GITHUB_TOKEN in .env"
else
  echo "ERROR: Unexpected response"
  echo "Body: $body"
fi

echo ""
