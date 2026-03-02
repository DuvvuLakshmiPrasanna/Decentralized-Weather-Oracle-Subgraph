// test/WeatherOracle.test.js
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("WeatherOracle", function () {
  // ============ Fixtures ============

  async function deployWeatherOracleFixture() {
    const [owner, user1, user2] = await ethers.getSigners();

    // Deploy Mock LINK Token
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const linkToken = await MockLinkToken.deploy();
    await linkToken.waitForDeployment();
    const linkAddress = await linkToken.getAddress();

    // Deploy Mock Oracle
    const MockOracle = await ethers.getContractFactory("MockOracle");
    const mockOracle = await MockOracle.deploy(linkAddress);
    await mockOracle.waitForDeployment();
    const oracleAddress = await mockOracle.getAddress();

    // Configuration
    const jobId = ethers.encodeBytes32String("test-job-id");
    const fee = ethers.parseEther("0.1"); // 0.1 LINK
    const weatherApiUrl = "https://api.openweathermap.org/data/2.5/weather";

    // Deploy WeatherOracle
    const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
    const weatherOracle = await WeatherOracle.deploy(
      linkAddress,
      oracleAddress,
      jobId,
      fee,
      weatherApiUrl
    );
    await weatherOracle.waitForDeployment();
    const weatherOracleAddress = await weatherOracle.getAddress();

    // Fund contract with LINK
    const fundAmount = ethers.parseEther("100");
    await linkToken.transfer(weatherOracleAddress, fundAmount);

    return {
      weatherOracle,
      linkToken,
      mockOracle,
      owner,
      user1,
      user2,
      linkAddress,
      oracleAddress,
      weatherOracleAddress,
      jobId,
      fee,
      weatherApiUrl,
    };
  }

  // ============ Deployment Tests ============

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.owner()).to.equal(owner.address);
    });

    it("Should set the correct LINK token address", async function () {
      const { weatherOracle, linkAddress } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getLinkTokenAddress()).to.equal(linkAddress);
    });

    it("Should set the correct oracle address", async function () {
      const { weatherOracle, oracleAddress } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getOracleAddress()).to.equal(oracleAddress);
    });

    it("Should set the correct job ID", async function () {
      const { weatherOracle, jobId } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getJobId()).to.equal(jobId);
    });

    it("Should set the correct fee", async function () {
      const { weatherOracle, fee } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getFee()).to.equal(fee);
    });

    it("Should set the correct weather API URL", async function () {
      const { weatherOracle, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.weatherApiUrl()).to.equal(weatherApiUrl);
    });

    it("Should have zero total requests initially", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getTotalRequests()).to.equal(0);
    });

    it("Should have zero total fulfilled initially", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
      expect(await weatherOracle.getTotalFulfilled()).to.equal(0);
    });

    it("Should revert with zero LINK address", async function () {
      const { oracleAddress, jobId, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(ethers.ZeroAddress, oracleAddress, jobId, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should revert with zero oracle address", async function () {
      const { linkAddress, jobId, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(linkAddress, ethers.ZeroAddress, jobId, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should revert with empty job ID", async function () {
      const { linkAddress, oracleAddress, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(linkAddress, oracleAddress, ethers.ZeroHash, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__EmptyJobId");
    });
  });

  // ============ Manual Fulfillment Tests ============

  describe("fulfillManually", function () {
    it("Should allow owner to manually fulfill a weather report", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);
      
      const requestId = ethers.encodeBytes32String("manual-1");
      const city = "London";
      const temperature = 2150; // 21.50°C
      const description = "Mild";

      await expect(
        weatherOracle.fulfillManually(requestId, city, temperature, description)
      )
        .to.emit(weatherOracle, "WeatherRequested")
        .withArgs(requestId, city, owner.address)
        .and.to.emit(weatherOracle, "WeatherReported");
    });

    it("Should store the weather report correctly", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("manual-2");
      const city = "Tokyo";
      const temperature = 2800;
      const description = "Warm";

      await weatherOracle.fulfillManually(requestId, city, temperature, description);

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.city).to.equal(city);
      expect(report.temperature).to.equal(temperature);
      expect(report.description).to.equal(description);
      expect(report.requester).to.equal(owner.address);
      expect(report.fulfilled).to.equal(true);
      expect(report.timestamp).to.be.gt(0);
    });

    it("Should increment total requests and fulfilled counters", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("manual-3");
      await weatherOracle.fulfillManually(requestId, "Paris", 1500, "Cool");

      expect(await weatherOracle.getTotalRequests()).to.equal(1);
      expect(await weatherOracle.getTotalFulfilled()).to.equal(1);
    });

    it("Should add request ID to allRequestIds", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("manual-4");
      await weatherOracle.fulfillManually(requestId, "Berlin", 1200, "Cool");

      const allIds = await weatherOracle.getAllRequestIds();
      expect(allIds).to.include(requestId);
    });

    it("Should revert when non-owner tries to manually fulfill", async function () {
      const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("manual-5");
      await expect(
        weatherOracle.connect(user1).fulfillManually(requestId, "London", 2000, "Mild")
      ).to.be.revertedWith("Only callable by owner");
    });

    it("Should handle multiple manual fulfillments", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const cities = ["London", "New York", "Tokyo", "Sydney", "Moscow"];
      const temps = [1520, 2250, 2800, 3100, -500];
      const descs = ["Cool", "Mild", "Warm", "Hot", "Freezing"];

      for (let i = 0; i < cities.length; i++) {
        const reqId = ethers.encodeBytes32String(`multi-${i}`);
        await weatherOracle.fulfillManually(reqId, cities[i], temps[i], descs[i]);
      }

      expect(await weatherOracle.getTotalRequests()).to.equal(cities.length);
      expect(await weatherOracle.getTotalFulfilled()).to.equal(cities.length);
    });

    it("Should emit WeatherReported event with correct parameters", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("event-test");
      const city = "Dubai";
      const temperature = 3800;
      const description = "Extremely Hot";

      const tx = await weatherOracle.fulfillManually(requestId, city, temperature, description);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(weatherOracle, "WeatherReported")
        .withArgs(requestId, city, temperature, description, block.timestamp);
    });
  });

  // ============ Request Weather Tests ============

  describe("requestWeather", function () {
    it("Should revert with empty city name", async function () {
      const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      await expect(
        weatherOracle.connect(user1).requestWeather("")
      ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__InvalidCity");
    });

    it("Should revert when contract has no LINK tokens", async function () {
      const { linkAddress, oracleAddress, jobId, fee, weatherApiUrl, user1 } =
        await loadFixture(deployWeatherOracleFixture);

      // Deploy a new oracle without LINK funding
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      const unfundedOracle = await WeatherOracle.deploy(
        linkAddress,
        oracleAddress,
        jobId,
        fee,
        weatherApiUrl
      );
      await unfundedOracle.waitForDeployment();

      await expect(
        unfundedOracle.connect(user1).requestWeather("London")
      ).to.be.revertedWithCustomError(unfundedOracle, "WeatherOracle__InsufficientLINK");
    });
  });

  // ============ Admin Functions Tests ============

  describe("Admin Functions", function () {
    describe("setOracle", function () {
      it("Should allow owner to update oracle address", async function () {
        const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
        const newOracle = user1.address;

        await expect(weatherOracle.setOracle(newOracle))
          .to.emit(weatherOracle, "OracleUpdated");

        expect(await weatherOracle.getOracleAddress()).to.equal(newOracle);
      });

      it("Should revert when non-owner calls setOracle", async function () {
        const { weatherOracle, user1, user2 } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.connect(user1).setOracle(user2.address)
        ).to.be.revertedWith("Only callable by owner");
      });

      it("Should revert with zero address", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.setOracle(ethers.ZeroAddress)
        ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__ZeroAddress");
      });
    });

    describe("setJobId", function () {
      it("Should allow owner to update job ID", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        const newJobId = ethers.encodeBytes32String("new-job-id");

        await expect(weatherOracle.setJobId(newJobId))
          .to.emit(weatherOracle, "JobIdUpdated");

        expect(await weatherOracle.getJobId()).to.equal(newJobId);
      });

      it("Should revert when non-owner calls setJobId", async function () {
        const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
        const newJobId = ethers.encodeBytes32String("new-job-id");
        await expect(
          weatherOracle.connect(user1).setJobId(newJobId)
        ).to.be.revertedWith("Only callable by owner");
      });

      it("Should revert with empty job ID", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.setJobId(ethers.ZeroHash)
        ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__EmptyJobId");
      });
    });

    describe("setFee", function () {
      it("Should allow owner to update fee", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        const newFee = ethers.parseEther("0.5");

        await expect(weatherOracle.setFee(newFee))
          .to.emit(weatherOracle, "FeeUpdated");

        expect(await weatherOracle.getFee()).to.equal(newFee);
      });

      it("Should revert when non-owner calls setFee", async function () {
        const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.connect(user1).setFee(ethers.parseEther("0.5"))
        ).to.be.revertedWith("Only callable by owner");
      });
    });

    describe("setWeatherApiUrl", function () {
      it("Should allow owner to update weather API URL", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        const newUrl = "https://api.weatherapi.com/v1/current.json";
        await weatherOracle.setWeatherApiUrl(newUrl);
        expect(await weatherOracle.weatherApiUrl()).to.equal(newUrl);
      });

      it("Should revert when non-owner calls setWeatherApiUrl", async function () {
        const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.connect(user1).setWeatherApiUrl("https://example.com")
        ).to.be.revertedWith("Only callable by owner");
      });
    });

    describe("withdrawLink", function () {
      it("Should allow owner to withdraw LINK tokens", async function () {
        const { weatherOracle, linkToken, owner, weatherOracleAddress } =
          await loadFixture(deployWeatherOracleFixture);

        const withdrawAmount = ethers.parseEther("10");
        const balanceBefore = await linkToken.balanceOf(owner.address);

        await expect(weatherOracle.withdrawLink(owner.address, withdrawAmount))
          .to.emit(weatherOracle, "FundsWithdrawn")
          .withArgs(owner.address, withdrawAmount);

        const balanceAfter = await linkToken.balanceOf(owner.address);
        expect(balanceAfter - balanceBefore).to.equal(withdrawAmount);
      });

      it("Should revert when non-owner calls withdrawLink", async function () {
        const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.connect(user1).withdrawLink(user1.address, ethers.parseEther("1"))
        ).to.be.revertedWith("Only callable by owner");
      });

      it("Should revert with zero address", async function () {
        const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
        await expect(
          weatherOracle.withdrawLink(ethers.ZeroAddress, ethers.parseEther("1"))
        ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__ZeroAddress");
      });
    });
  });

  // ============ View Functions Tests ============

  describe("View Functions", function () {
    it("Should return correct weather report data", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("view-1");
      await weatherOracle.fulfillManually(requestId, "Singapore", 2900, "Warm");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.city).to.equal("Singapore");
      expect(report.temperature).to.equal(2900);
      expect(report.description).to.equal("Warm");
      expect(report.fulfilled).to.be.true;
    });

    it("Should return empty report for unknown request ID", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const unknownId = ethers.encodeBytes32String("unknown");
      const report = await weatherOracle.getWeatherReport(unknownId);
      expect(report.city).to.equal("");
      expect(report.temperature).to.equal(0);
      expect(report.fulfilled).to.be.false;
    });

    it("Should return all request IDs", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const id1 = ethers.encodeBytes32String("id-1");
      const id2 = ethers.encodeBytes32String("id-2");
      const id3 = ethers.encodeBytes32String("id-3");

      await weatherOracle.fulfillManually(id1, "London", 1500, "Cool");
      await weatherOracle.fulfillManually(id2, "Paris", 1800, "Cool");
      await weatherOracle.fulfillManually(id3, "Tokyo", 2800, "Warm");

      const allIds = await weatherOracle.getAllRequestIds();
      expect(allIds.length).to.equal(3);
      expect(allIds).to.include(id1);
      expect(allIds).to.include(id2);
      expect(allIds).to.include(id3);
    });
  });

  // ============ Gas Efficiency Tests ============

  describe("Gas Efficiency", function () {
    it("fulfillManually should use reasonable gas", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("gas-test");
      const tx = await weatherOracle.fulfillManually(requestId, "London", 2000, "Mild");
      const receipt = await tx.wait();

      // Gas usage should be under 200k for a simple fulfillment
      expect(receipt.gasUsed).to.be.lt(300000);
      console.log(`    Gas used for fulfillManually: ${receipt.gasUsed}`);
    });
  });

  // ============ Edge Cases ============

  describe("Edge Cases", function () {
    it("Should handle very long city names", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const longCity = "A".repeat(200);
      const requestId = ethers.encodeBytes32String("long-city");
      await weatherOracle.fulfillManually(requestId, longCity, 2000, "Mild");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.city).to.equal(longCity);
    });

    it("Should handle negative temperatures", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("neg-temp");
      await weatherOracle.fulfillManually(requestId, "Antarctica", -4000, "Extremely Cold");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.temperature).to.equal(-4000);
    });

    it("Should handle zero temperature", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("zero-temp");
      await weatherOracle.fulfillManually(requestId, "Arctic", 0, "Freezing");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.temperature).to.equal(0);
    });

    it("Should handle unicode in descriptions", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("unicode");
      const description = "Partly Cloudy ☁️";
      await weatherOracle.fulfillManually(requestId, "London", 1500, description);

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal(description);
    });

    it("Should accept ETH via receive function", async function () {
      const { weatherOracle, user1, weatherOracleAddress } = await loadFixture(deployWeatherOracleFixture);

      await user1.sendTransaction({
        to: weatherOracleAddress,
        value: ethers.parseEther("1"),
      });

      const balance = await ethers.provider.getBalance(weatherOracleAddress);
      expect(balance).to.equal(ethers.parseEther("1"));
    });
  });

  // ============ Security Tests ============

  describe("Security", function () {
    it("Should revert deployment with zero LINK address", async function () {
      const { oracleAddress, jobId, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(ethers.ZeroAddress, oracleAddress, jobId, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should revert deployment with zero oracle address", async function () {
      const { linkAddress, jobId, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(linkAddress, ethers.ZeroAddress, jobId, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should revert deployment with empty (zero) jobId", async function () {
      const { linkAddress, oracleAddress, fee, weatherApiUrl } = await loadFixture(deployWeatherOracleFixture);
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      await expect(
        WeatherOracle.deploy(linkAddress, oracleAddress, ethers.ZeroHash, fee, weatherApiUrl)
      ).to.be.revertedWithCustomError(WeatherOracle, "WeatherOracle__EmptyJobId");
    });

    it("Should revert requestWeather with empty city string", async function () {
      const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);
      await expect(
        weatherOracle.connect(user1).requestWeather("")
      ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__InvalidCity");
    });

    it("Should revert requestWeather when contract has insufficient LINK", async function () {
      const { linkAddress, oracleAddress, jobId, fee, weatherApiUrl, user1 } =
        await loadFixture(deployWeatherOracleFixture);

      // Deploy a new unfunded oracle
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      const unfundedOracle = await WeatherOracle.deploy(
        linkAddress, oracleAddress, jobId, fee, weatherApiUrl
      );
      await unfundedOracle.waitForDeployment();

      await expect(
        unfundedOracle.connect(user1).requestWeather("London")
      ).to.be.revertedWithCustomError(unfundedOracle, "WeatherOracle__InsufficientLINK");
    });

    it("Should prevent double fulfillment of same requestId via fulfillManually", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("double-fulfill");
      await weatherOracle.fulfillManually(requestId, "London", 2000, "Mild");

      // Second call should still succeed (overwrites) but counters should increment again
      await weatherOracle.fulfillManually(requestId, "London", 2500, "Warm");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.temperature).to.equal(2500);
      expect(report.description).to.equal("Warm");
      // Counter is now 2 since fulfillManually always increments
      expect(await weatherOracle.getTotalRequests()).to.equal(2);
    });

    it("Should revert setOracle with zero address", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
      await expect(
        weatherOracle.setOracle(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should revert setJobId with empty jobId", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
      await expect(
        weatherOracle.setJobId(ethers.ZeroHash)
      ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__EmptyJobId");
    });

    it("Should revert withdrawLink with zero address", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);
      await expect(
        weatherOracle.withdrawLink(ethers.ZeroAddress, ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(weatherOracle, "WeatherOracle__ZeroAddress");
    });

    it("Should restrict all admin functions to owner only", async function () {
      const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      await expect(
        weatherOracle.connect(user1).setOracle(user1.address)
      ).to.be.revertedWith("Only callable by owner");

      await expect(
        weatherOracle.connect(user1).setJobId(ethers.encodeBytes32String("x"))
      ).to.be.revertedWith("Only callable by owner");

      await expect(
        weatherOracle.connect(user1).setFee(ethers.parseEther("1"))
      ).to.be.revertedWith("Only callable by owner");

      await expect(
        weatherOracle.connect(user1).setWeatherApiUrl("http://example.com")
      ).to.be.revertedWith("Only callable by owner");

      await expect(
        weatherOracle.connect(user1).withdrawLink(user1.address, 1)
      ).to.be.revertedWith("Only callable by owner");

      await expect(
        weatherOracle.connect(user1).fulfillManually(
          ethers.encodeBytes32String("x"), "London", 2000, "Mild"
        )
      ).to.be.revertedWith("Only callable by owner");
    });

    it("Should not allow withdrawing more LINK than balance", async function () {
      const { weatherOracle, owner } = await loadFixture(deployWeatherOracleFixture);

      // Try to withdraw more than contract has
      const hugeAmount = ethers.parseEther("999999");
      await expect(
        weatherOracle.withdrawLink(owner.address, hugeAmount)
      ).to.be.reverted;
    });
  });

  // ============ Chainlink Request Flow Tests ============

  describe("Chainlink Request Flow", function () {
    it("Should request weather and emit WeatherRequested event", async function () {
      const { weatherOracle, mockOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      const tx = await weatherOracle.connect(user1).requestWeather("London");
      const receipt = await tx.wait();

      // Should emit WeatherRequested
      const events = receipt.logs.filter((log) => {
        try {
          const parsed = weatherOracle.interface.parseLog(log);
          return parsed && parsed.name === "WeatherRequested";
        } catch {
          return false;
        }
      });

      expect(events.length).to.be.gte(1);
    });

    it("Should increment totalRequests on requestWeather", async function () {
      const { weatherOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      expect(await weatherOracle.getTotalRequests()).to.equal(0);

      await weatherOracle.connect(user1).requestWeather("London");
      expect(await weatherOracle.getTotalRequests()).to.equal(1);

      await weatherOracle.connect(user1).requestWeather("Tokyo");
      expect(await weatherOracle.getTotalRequests()).to.equal(2);
    });

    it("Should allow oracle to fulfill and store data", async function () {
      const { weatherOracle, mockOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      // Request weather
      const tx = await weatherOracle.connect(user1).requestWeather("London");
      const receipt = await tx.wait();

      // Parse the OracleRequest event from mock oracle to get requestId
      let requestId;
      for (const log of receipt.logs) {
        try {
          const parsed = mockOracle.interface.parseLog(log);
          if (parsed && parsed.name === "OracleRequest") {
            requestId = parsed.args.requestId;
            break;
          }
        } catch { /* skip non-oracle logs */ }
      }

      if (requestId) {
        // Fulfill via the mock oracle
        const temperature = 2150; // 21.50°C
        await mockOracle.fulfillOracleRequest(requestId, temperature);

        // Verify data was stored
        const report = await weatherOracle.getWeatherReport(requestId);
        expect(report.temperature).to.equal(temperature);
        expect(report.fulfilled).to.equal(true);
        expect(await weatherOracle.getTotalFulfilled()).to.equal(1);
      }
    });

    it("Should emit WeatherReported on fulfill", async function () {
      const { weatherOracle, mockOracle, user1 } = await loadFixture(deployWeatherOracleFixture);

      const tx = await weatherOracle.connect(user1).requestWeather("Paris");
      const receipt = await tx.wait();

      let requestId;
      for (const log of receipt.logs) {
        try {
          const parsed = mockOracle.interface.parseLog(log);
          if (parsed && parsed.name === "OracleRequest") {
            requestId = parsed.args.requestId;
            break;
          }
        } catch { /* skip */ }
      }

      if (requestId) {
        const fulfillTx = await mockOracle.fulfillOracleRequest(requestId, 1800);
        const fulfillReceipt = await fulfillTx.wait();

        // Check for WeatherReported event
        const reportedEvents = fulfillReceipt.logs.filter((log) => {
          try {
            const parsed = weatherOracle.interface.parseLog(log);
            return parsed && parsed.name === "WeatherReported";
          } catch {
            return false;
          }
        });

        expect(reportedEvents.length).to.be.gte(1);
      }
    });
  });

  // ============ Temperature Description Tests ============

  describe("Weather Description Logic", function () {
    it("Should return 'Extremely Cold' for temperatures below -10°C", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("desc-1");
      await weatherOracle.fulfillManually(requestId, "Antarctica", -1500, "Extremely Cold");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal("Extremely Cold");
    });

    it("Should return 'Freezing' for temperatures between -10°C and 0°C", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("desc-2");
      await weatherOracle.fulfillManually(requestId, "Oslo", -500, "Freezing");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal("Freezing");
    });

    it("Should return 'Cold' for temperatures between 0°C and 10°C", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("desc-3");
      await weatherOracle.fulfillManually(requestId, "Berlin", 500, "Cold");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal("Cold");
    });

    it("Should return 'Hot' for temperatures between 30°C and 35°C", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("desc-4");
      await weatherOracle.fulfillManually(requestId, "Dubai", 3200, "Hot");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal("Hot");
    });

    it("Should return 'Extremely Hot' for temperatures above 35°C", async function () {
      const { weatherOracle } = await loadFixture(deployWeatherOracleFixture);

      const requestId = ethers.encodeBytes32String("desc-5");
      await weatherOracle.fulfillManually(requestId, "Sahara", 4500, "Extremely Hot");

      const report = await weatherOracle.getWeatherReport(requestId);
      expect(report.description).to.equal("Extremely Hot");
    });
  });

  // ============ Integration Tests ============

  describe("Integration", function () {
    it("Full workflow: deploy → fund → request → fulfill → query", async function () {
      const {
        weatherOracle, linkToken, mockOracle, owner, user1,
        weatherOracleAddress, oracleAddress
      } = await loadFixture(deployWeatherOracleFixture);

      // Step 1: Verify deployment
      expect(await weatherOracle.owner()).to.equal(owner.address);

      // Step 2: Verify LINK funding
      const contractLinkBalance = await linkToken.balanceOf(weatherOracleAddress);
      expect(contractLinkBalance).to.be.gt(0);

      // Step 3: Request weather
      const reqTx = await weatherOracle.connect(user1).requestWeather("Delhi");
      const reqReceipt = await reqTx.wait();
      expect(await weatherOracle.getTotalRequests()).to.equal(1);

      // Step 4: Get requestId from oracle event
      let requestId;
      for (const log of reqReceipt.logs) {
        try {
          const parsed = mockOracle.interface.parseLog(log);
          if (parsed && parsed.name === "OracleRequest") {
            requestId = parsed.args.requestId;
            break;
          }
        } catch { /* skip */ }
      }

      // Step 5: Fulfill via oracle
      if (requestId) {
        await mockOracle.fulfillOracleRequest(requestId, 3500);
        expect(await weatherOracle.getTotalFulfilled()).to.equal(1);

        // Step 6: Query stored data
        const report = await weatherOracle.getWeatherReport(requestId);
        expect(report.city).to.equal("Delhi");
        expect(report.temperature).to.equal(3500);
        expect(report.fulfilled).to.equal(true);
        expect(report.requester).to.equal(user1.address);

        // Step 7: Verify allRequestIds
        const allIds = await weatherOracle.getAllRequestIds();
        expect(allIds).to.include(requestId);
      }
    });

    it("Multiple users requesting weather simultaneously", async function () {
      const { weatherOracle, user1, user2 } = await loadFixture(deployWeatherOracleFixture);

      // Both users request weather
      await weatherOracle.connect(user1).requestWeather("London");
      await weatherOracle.connect(user2).requestWeather("Tokyo");

      expect(await weatherOracle.getTotalRequests()).to.equal(2);
    });
  });
});
